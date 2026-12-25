---
title: "DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する"
description: >
  Mac Studio（M3 Ultra / 512 GiB）の TensorFold 環境で、DeepSeek-V4.1-Flash-1214 の <think> 区間に上位候補トークン埋め込みを確率混合する Soft Thinking と Marlin 系 RMS ノルム整合を実装し、投機デコード（DSpark MTP）との損益分岐から 5 分野 24 問の対比較・統計検定、既定 OFF とした採否判断までを記録した。
type: "essay"
published: 2026-12-25T18:10:00+09:00
status: "stable"
featured: false
tags:
  - llm
  - inference
  - reasoning
  - benchmark
language: "ja"
github: "https://github.com/forest1040/Marlin"
---

> この記事は [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/) で整えた環境の上で、2026 年 12 月 25 日に推論アルゴリズム側（潜在空間 CoT）を検証した記録です。
> ハードウェア側（80 コア GPU と 32 コア Apple Neural Engine の 40 層並列実行および両者の 2×2 直交比較）は [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/) にまとめています。

Chain-of-Thought（`<think>...</think>`）推論では、モデルは毎ステップ 129,280 語彙に対する確率分布を計算しながら、次のステップへ渡すときには 1 個の離散トークン ID に丸めて残りの候補情報を捨てています。

ここで追加学習なしに、`</think>` が出るまでの思考区間だけ上位 `K` 個の候補トークンの埋め込みベクトル `E[i]` を確率重みで混合して次ステップへ渡せば（Soft Thinking）、分岐探索の情報落ちが減って正答率が上がったり、思考ステップ数が縮んだりするのではないか──というのが今回の出発点です。

ただし、実用環境（Mac Studio M3 Ultra 512 GiB 上の `TensorFold-sioq` + `DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd`）には、すでに 3 層 DSpark MTP による投機的デコード（`60〜90 tok/s`）が入っています。連続ベクトルを混ぜるステップでは次トークン以降の離散ドラフト木が組めないため、本当に実時間で得をするのかは自明ではありません。

そこで今回は、コードを書く前にまず損益分岐点（何 % 思考トークンが減れば DSpark に実時間で勝てるか）を確定させ、続いて厳密な同値性ゲート、Marlin 系の埋め込み RMS ノルム整合、DSpark MTP との区間・動的切替、そして 5 分野 24 問の自動採点ベンチマークまでを段階的に検証しました。

---

## 1. Phase 0：投機デコード（DSpark MTP）時代の損益分岐の壁

実装前に、同じ Mac Studio 上で `TensorFold` の Plain（`--no-drafts`、1 トークン逐次生成）と DSpark MTP を、`<think>...</think>` の思考区間と `</think>` 以降の最終回答区間に分けて測りました（`temperature=0`、全 10 ケースで Plain と DSpark の出力 SHA-256 は 0-byte 完全一致）。

ここで重要な事実が分かりました。DSpark MTP は英文コードや最終回答では `80〜88 tok/s` 出る一方、探索的に言葉が揺れる `<think>...</think>` 区間内ではドラフト採択率が下がって平均 `64.59 tok/s`（Plain `35.51 tok/s` の `1.82 倍`）に留まり、`</think>` を抜けた瞬間に `86.64 tok/s`（Plain の `2.42 倍`）へ跳ね上がります。

この実測速度を損益分岐式 `N' / r' + C < N / r` に代入すると、DSpark MTP の壁時計時間を下回るために必要な思考ステップ削減率は次のとおりでした。

| 実行方式 | `<think>` 速度 | 回答区間速度 | 4 課題合算の必要思考削減率 | 長文回答課題 (`think_logic_ja`) の必要削減率 |
|---|---:|---:|---:|---:|
| 全区間 Plain + Soft（回答も DSpark なし） | `35.51 tok/s` | `35.51 tok/s` | `52.4%` | `63.7%` |
| 区間切替（`<think>` 内のみ Soft → `</think>` 以降 DSpark 復帰） | `35.51 tok/s` | `86.64 tok/s` | `45.0%`（オーバーヘッド込 `47.9%`） | `44.1%`（同 `46.8%`） |
| 動的切替（高エントロピー分岐の 20〜30% のみ Soft、残りは DSpark） | 約 `55〜59 tok/s` | `86.64 tok/s` | 約 `12〜18%` | 約 `12〜18%` |

論文の多くは非投機の Plain デコード同士でステップ数や時間を比べていますが、実用的な MTP 投機デコードが動いている環境では、全区間 Plain + Soft で実時間逆転するには思考長を半分以下（`52〜64%` 削減）にしなければなりません。一方で `</think>` 以降に DSpark を復帰させる「区間切替」や、迷っている分岐点だけ Soft 混合を入れる「動的切替」ならハードルが大きく下がります。

---

## 2. DeepSeek-V4.1（Engram + 4 ストリーム mHC + CSA2）への実装と 4 つの罠

`TensorFold-sioq` の内部構造を調べると、潜在ベクトル注入にとって非常に都合の良い分離が見つかりました。

- 非量子化 BF16 埋め込みテーブル: SiOQ 量子化チェックポイントでも、語彙埋め込み `Top.embed` は非量子化の生 BF16 `[129280][5120]`（約 `1.23 GiB`、`MTLResourceStorageModeShared`）のまま Unified Memory 上に置かれており、逆量子化なしで直接参照できます。
- Engram 4-gram ハッシュ履歴と Transformer 入力の完全分離: 189 GiB の Engram（Layer 1 / Layer 14）のハッシュ計算と NVMe プリフェッチは CPU 側の離散履歴 `s.hist` と `b.ids` だけを読み、Transformer 40 層の初期入力は `encodeEmbed()` だけが 4 ストリーム mHC `b.streams[0]`（`[rows][4][5120]` BF16）と `b.pres[0] = (1, 0, 0, 0)` を作ります。したがって、`s.hist` と `b.ids` には代表トークン ID `a` をそのまま記録し、`encodeEmbed()` だけを混合ベクトル `z = (1 - alpha) * E[a] + alpha * z_soft` に差し替えれば、Engram と 40 層本体を一切壊さずに潜在入力を注入できます。

一方で、実際に動かして回帰テストを通すには次の 4 つの罠を潰す必要がありました。

1. 特別・制御トークンの混入防止: `<think>` (`128821`)、`</think>` (`128822`)、`<｜User｜>`、DSML ツールトークン、`dspark_noise_token` (`128799`) などが Top-K 混合に混ざると状態遷移や出力形式が壊れます。`tokenizer.json` 全 `129,280` 語彙を検査したところ、通常の BPE 語彙は連続区間 `[3, 128000)` に完全一致していたため（`0..2` と `128000..129279` の計 `1,283` 個が特別・制御トークン）、代表トークン選択は全語彙（＋文法マスク）で行い、混合候補 `TopK` からのみ特別トークンを除外しました。
2. INT8 `lm_head` スクリーニングによる 2 位以下ロジットの欠落: `TF_DSV41_LM_HEAD_SCREEN=1` が有効なとき、greedy（`temperature=0`）設定だと `requiredK() = 1` となり、2 位以下の厳密ロジットが再スコアされない経路があります。Soft Thinking 有効スロットを含む launch ではフル BF16/LBF11 `lm_head` を通すようにしました。
3. Prompt Cache 汚染の隔離: TensorFold は `<think>` 直前のプロンプト末尾（離散状態）と、生成完了後の全文 KV の 2 箇所でキャッシュを保存します。1 回でも Soft ステップ（`alpha > 0`）を走らせたスロットは完了後 KV の保存だけを抑止し、`<think>` 直前の離散プロンプトキャッシュだけを安全に再利用するようにしました。
4. 単一 Threadgroup Metal 融合カーネル化: `soft_think.zig` 内に 256 スレッド単一 Threadgroup の融合カーネル `tf_dsv41_soft_embed` を実装し、BF16 埋め込み加重和・RMS 削減・4 ストリーム展開を GPU 上で完結させました。287 GiB 実機での速度オーバーヘッドは 1% 未満（離散 `35.83 tok/s` に対し `35.47〜35.88 tok/s`）です。

性能測定に入る前に必須同値性テスト（Test 1: `alpha = 0`、Test 2: `K = 1, alpha = 1, RMS = none`、Test 3: CPU `float64` 独立参照との BF16 1-ULP 一致、Test 4: `</think>` 直後 3 位置を含む Engram 4-gram lookback 一致）を実行し、すべて未変更バイナリと SHA-256 が 0-byte 完全一致することを確認しました。

---

## 3. Phase 2：なぜ単純な確率混合では伸びず、Marlin 系 `RMS=pre` が効くのか

ここが一番面白い実験結果でした。6 つの Thinking 課題（数論・2-hop ベイズ・コードトレース・日本語論理・組合せ剰余・3-hop 連鎖）を使って、Plain モードで `K`・`alpha`・RMS 補正方式をスイープした結果です。

| 条件ラベル | 設定 (`K`, `alpha`, `RMS`, 早期終了) | 正答数 | 合計 `N_think` (対 `E0`) | 総生成時間 | `<think>` 速度 |
|---|---|:---:|---:|---:|---:|
| `E0` | 離散ベースライン (`SOFT_THINK=0`) | `6 / 6` | `1,473` (基準) | `46.13 s` | `35.83 tok/s` |
| `E1` | `K=4, alpha=0.25, RMS=none` | `6 / 6` | `1,463` (`-0.7%`) | `43.85 s` | `35.63 tok/s` |
| `E2` | `K=8, alpha=0.25, RMS=none` | `6 / 6` | `1,548` (`+5.1%`) | `46.34 s` | `35.53 tok/s` |
| `E3` | `K=8, alpha=0.50, RMS=none` | `6 / 6` | `1,513` (`+2.7%`) | `45.90 s` | `35.55 tok/s` |
| `E5` | `K=16, alpha=0.50, RMS=none` | `6 / 6` | `1,503` (`+2.0%`) | `44.88 s` | `35.69 tok/s` |
| `F1` *(凍結採用)* | `K=8, alpha=0.50, RMS=pre` | `6 / 6` | `1,396` (`-5.2%`) | `44.61 s` | `35.47 tok/s` |
| `F2` | `K=8, alpha=0.50, RMS=post` | `6 / 6` | `1,551` (`+5.3%`) | `48.49 s` | `35.66 tok/s` |
| `X1` | 離散 (`alpha=0`) + 早期終了 (`CLOSE_GAP=2.5`) | `6 / 6` | `1,467` (`-0.4%`) | `45.79 s` | `35.95 tok/s` |
| `X2` | `F1` (`RMS=pre`) + 早期終了 (`CLOSE_GAP=2.5`) | `6 / 6` | `1,351` (`-8.3%`) | `43.16 s` | `35.88 tok/s` |

補正なし（`RMS=none`）で複数トークンの埋め込みを凸結合 `z_soft = sum(p_i * E[i])` すると、高次元空間で直交に近いベクトル同士が打ち消し合うため、合成ベクトルの RMS ノルムが通常の単一トークン埋め込みより必ず縮みます。Layer 0 の `hcmix` / `attn_norm` に入る入力スケールが想定分布からずれる結果、`E2`・`E3`・`E5` では思考トークン数が `1,473 → 1,503〜1,548` と逆に間延びしました。

これに対し、モデルロード時に通常語彙 `[3, 128000)` 全体の平均埋め込み RMS `bar_r` を `float64` で 1 回前計算しておき、`z_soft` の RMS を `bar_r` に揃えてから `(1 - alpha) * E[a]` と混ぜる Marlin 系の事前正規化 `RMS=pre`（条件 `F1`）を入れると、6 問すべて正答のまま合計思考トークン数が `1,396`（全体 `-5.2%`、数論単体で `-30.7%`、2-hop ベイズで `-27.0%`）へ自然に縮みました。

さらに「単に早く打ち切っただけではないか」を切り分ける 2×2 実験（`E0` / `X1` / `F1` / `X2`）でも、離散 CoT に早期終了規則だけを入れた `X1` は `-0.4%`（`1,467` tok）しか動かないのに対し、`F1` と組み合わせた `X2` は `-8.3%`（`1,351` tok、数論 `-34.4%`）まで縮んでおり、`RMS=pre` 付きの潜在混合が推論収束時の `</think>` 確信度を実質的に押し上げていることが確認できました。

---

## 4. Phase 3：DSpark MTP との区間切替 (`G1`)・動的切替 (`G3`)

Phase 2 で凍結した `F1`（`K=8, alpha=0.50, T_soft=1.0, RMS=pre`）を DSpark MTP 経路（`lanes.zig` / `target.zig`）と統合し、2 つの切替モードを実装しました。

1. 区間切替 `G1`（`TF_DSV41_SOFT_MODE=segment`）: `<think>...</think>` の間だけ DSpark ドラフト提案をスキップして 1 ステップ Soft 混合を回し（その間も target 側の Layer 37/38/39 タップ履歴 `s.ring` は毎ステップ記録し続ける）、`</think>` が出た瞬間に `lane_ingest.catchUp` で直近窓を再同期（オーバーヘッド `25 ms` 未満）して回答区間で `80〜86 tok/s` の DSpark 投機デコードへ復帰します。
2. 動的切替 `G2〜G4`（`TF_DSV41_SOFT_MODE=dynamic`）: `<think>` の中でも Top-1 と Top-2 のロジット差が小さい分岐点（`top1 - top2 <= margin_max`）の確定境界でのみ 1 ステップ Soft 混合を入れ、定型的な式展開やコード断片では DSpark をそのまま走らせます。`<think>` 区間内でも `55.3〜58.6 tok/s`（純 DSpark の約 91% の速度）を維持でき、`hard_3hop_chain` 単体では純 DSpark を実時間でも上回りました（`1.67s` vs `1.78s`）。

あわせて本番機能との回帰テスト（Test 5: Prompt Cache 665 tok ヒット時の未キャッシュ実行との SHA-256 完全一致、Test 6: 投機ドラフト棄却時の巻き戻し非漏洩、Test 7: NIAH 8K 3 位置・32K・`json_schema`・`tool_choice: "required"`・`logprobs`・`--parallel 2` 同時実行）もすべて PASS しています。

---

## 5. Phase 4：5 分野・全 24 問の難問対比較と統計検定

開発分割で使った易しめの問題ではなく、離散 CoT でも時間切れや探索迷走が起きる 5 分野・全 24 問の自動採点ベンチマークを組み、凍結済みの `D`（純 DSpark 離散）・`G1`（区間 Soft + `RMS=pre`）・`G3`（動的 Soft `margin <= 2.5` + `RMS=pre`）の 3 条件（計 72 実行、`temperature=0`）を対比較しました。

| タスク分野（問題数） | `D` 純 DSpark 離散 | `G1` 区間 Soft + `RMS=pre` | `G3` 動的 Soft (`margin<=2.5`) | 分野別の結果 |
|---|:---:|:---:|:---:|---|
| 1. コンテスト数学・組合せ (6) | `3 / 6` (`204.9s`) | `4 / 6` (`356.4s`) | `4 / 6` (`246.3s`) | `math_grid_odd2x2`（正解 `130`）を `G1`・`G3` のみ正答（`G3` は `2,397` tok・`46.6s` で `D` の上限不達 `48.8s` より速く完走） |
| 2. 多段論理・非可換状態追跡 (5) | `4 / 5` (`7,911` tok, `129.6s`) | `4 / 5` (`7,398` tok, `210.5s`) | `3 / 5` (`8,283` tok, `154.4s`) | `G1` は `4/5` 維持のまま思考トークン数を `-6.5%` 短縮（`dag_critpath` `-12.2%`、`clock_lock` `-16.6%`） |
| 3. CRUXEval 難問 Python トレース (5) | `5 / 5` (`4,638` tok, `78.3s`) | `5 / 5` (`4,235` tok, `125.3s`) | `5 / 5` (`4,423` tok, `82.1s`) | 全条件満点。`G1` は思考長 `-8.7%`（`lru_mut_key` で `1,309 → 962` tok = `-26.5%`）。`G3` は `lru_mut_key` で実時間 `-20%`（`18.4s` vs `23.0s`） |
| 4. 1-shot 実コードバグ修正 (4) | `0 / 4` *(上限打切)* | `0 / 4` *(上限打切)* | `0 / 4` *(上限打切)* | [FTQC 距離 2→3 バグ修正](/essays/local-llm-ftqc-d2-to-d3/) 等は対話ツールなしの 3K〜4K トークン予算では全条件 `<think>` 内で上限到達 |
| 5. 16K〜32K 長文多段・逆順ポインタ (4) | `4 / 4` (`708` tok, `148.1s`) | `4 / 4` (`841` tok, `160.8s`) | `4 / 4` (`773` tok, `150.9s`) | 32K 文脈の 4 段逆順ポインタ追跡を含め全条件 `4/4` 満点。CSA2 4 層圧縮 KV + Top-512 疎インデクサへの悪影響なし |
| 全体合計 (24 問) | `16 / 24 (66.67%)`<br>`844.9s` (`52.8s` / 正答) | `17 / 24 (70.83%)`<br>`1,281.9s` (`75.4s` / 正答) | `16 / 24 (66.67%)`<br>`984.2s` (`61.5s` / 正答) | 精度最高は `G1`（`+4.17%`、1 勝 0 敗）、実時間効率最高は `D`（`52.8s` / 正答） |

### 結果から見えたこと

1. 勝利ケースとステップ圧縮の中身: 5×5 の 2 値行列ですべての 2×2 小行列の和が奇数になる個数を求める `math_grid_odd2x2`（正解 `130`）では、離散 `D` が 3,072 トークン上限まで分岐探索を続けて時間切れになったのに対し、`G1` と `G3` はどちらも列偶奇の XOR 不変量を導出して正答しました。また `D` と `G1` がともに自然停止した 16 問では、誤答は両条件とも 0 件のまま、`G1` が総思考トークン数を `13,368 → 13,015`（`-2.64%`）減らしています。
2. 統計検定: `G1` 対 `D` の 10,000 回対ブートストラップによる正答率差の 95% 信頼区間は `[0.00%, +12.50%]`（負けた問題が 0 件のため下限 `0.00%`）、24 問規模での二側正確 McNemar 検定は `p = 1.00` でした。一方、正答 1 件あたり秒数の差の 95% 信頼区間は `[+12.57s, +40.17s]` で、壁時計時間では純 DSpark `D`（`52.8s` vs `75.4s`）が明確に優位です。
3. 固定スロット反復ワーキングメモリ（Phase 5 実験 H）を見送った理由: 32K 文脈の逆順 4 段ポインタ課題を含め、長文・多段課題では 1 パスの CoT がすでに高い正答率（長文 `4/4`、論理 `4/5`）を出しており、解けなかった 7 問の原因はすべて「プロンプト情報の忘却」ではなく「単一パス内の探索木・全文コード出力が 3K〜4K トークン上限を超えたこと（`finish_reason = length`）」でした。そのためプロンプト再読型の反復メモリへ進むより、[Apple Neural Engine による Prefill ハードウェア並列化](/essays/deepseek-v41-tensorfold-ane-and-latentloop/) へ進む方が実利が大きいと判断しました。

---

## 6. 採否判断と使い分け

以上の結果から、設計書で事前に決めていた採否ルールに従い、次の運用方針に落ち着きました。

- 普段使い・OpenCode エージェントの既定設定: 不採用（`TF_DSV41_SOFT_THINK=0`、純 DSpark MTP を維持）。無効時のメモリ・速度オーバーヘッドは完全にゼロであり、ツールを何十ターンも回すエージェント用途では `61〜90 tok/s` で回る純 DSpark の方が制限時間内に約 1.4〜1.8 倍多くの検証サイクルを回せます。
- 1 発回答の難問・トークン予算制約時のオプトイン機能: 採用（統合運用ブランチ `feat/dsv41-ane-latentloop` に保持）。ツール実行なしの 1 発回答で組合せ数学・多段論理・複雑なコードトレースを解かせるときや、`max_tokens` 上限が厳しいときには、`G1`（`TF_DSV41_SOFT_THINK=1 TF_DSV41_SOFT_K=8 TF_DSV41_SOFT_ALPHA=0.50 TF_DSV41_SOFT_RMS=pre TF_DSV41_SOFT_MODE=segment`）が離散ベースラインに対して負けなし（1 勝 0 敗）の精度優先モードとして機能します。

```sh
# 統合運用スクリプトでの精度優先モード起動（ANE 40 層 Prefill 並列 + Soft Thinking G1）
make start SOFT_THINK=1
```

### 関連リポジトリ

- 統合運用ブランチ（ANE Prefill + LatentLoop Soft Thinking）: [forest1040/TensorFold (`feat/dsv41-ane-latentloop`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-ane-latentloop)
- Soft Thinking 単体ブランチ: [forest1040/TensorFold (`feat/latentloop-soft-thinking`)](https://github.com/forest1040/TensorFold/tree/feat/latentloop-soft-thinking)
- 設計書・Phase 0〜4 ベンチマーク・生データ・統計検定一式: [forest1040/Marlin](https://github.com/forest1040/Marlin)

---

<small>前の記事: [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/) / 続き（ハードウェア並列化編）: [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/)。</small>
