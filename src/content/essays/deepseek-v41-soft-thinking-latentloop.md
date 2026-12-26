---
title: "DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する"
description: >
  Mac Studio（M3 Ultra / 512 GiB）の TensorFold 環境で、DeepSeek-V4.1-Flash-1214 の <think> 区間に上位候補トークン埋め込みを確率混合する Soft Thinking と Marlin 系 RMS ノルム整合、DSpark ドラフト混合ベクトルを一括検証する投機的 Soft Thinking（Draft-Soft Batch Verify と決定論的 exact ゲート）、さらにマルチターン・ツール対話向けの分離 Soft KV キャッシュまで実装・検証した記録。
type: "essay"
published: 2026-12-25T18:10:00+09:00
updated: 2026-12-26T13:45:00+09:00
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

## 6. 追記：真の投機的ソフトシンク（Draft-Soft Batch Verify）の実装と 24 問パレート検証

ここまでの結果で、区間切替 `G1` が正答率（`17 / 24`）を上げながら壁時計時間（`1,281.9s` vs 純 DSpark `844.9s`）で負けた理由ははっきりしています。`G1` は「40 層本体が出した確率分布で作った混合ベクトルだけを次ステップの入力と認める」ため、`<think>` の間ずっと 287 GiB の重みを 1 トークンずつ読み直して `36.4 tok/s` に落ちていたからです。

では、`<think>` の中でも DSpark MTP の複数行一括検証をそのまま回す「投機的 Soft Thinking（Draft-Soft Batch Verify）」は組めないでしょうか。

TensorFold の 3 層 DSpark ドラフタは、本体第 37〜39 層の特徴タップと本体の `lm_head`（`129,280` 語彙）に加え、rank-256 の Markov 2-gram 遷移バイアスを持っています。そこで `TF_DSV41_SOFT_MODE=speculative` として次の 3 段階を実装しました。

1. DSpark 並列ブロック `[anchor, noise x 4]` の先頭行（`anchor`）にも直前の保留混合ベクトル `z_0` を `tf_dsv41_soft_embed` で注入し（`ANCHOR=1`）、GPU で抽出した上位 128 候補に Markov 遷移補正を加えたロジットから、通常語彙 `[3, 128000)` の上位 `K = 8` 分布と Marlin `RMS=pre` 正規化済みのドラフト混合ベクトル列 `(z_hat_1 .. z_hat_4)` を構築します。
2. 40 層本体の 1 パス Verify に複数行連続ベクトル `[z_0, z_hat_1 .. z_hat_4]` をまとめて投入し、各行の真の 40 層ロジットから代表トークン `a_j` と真のソフト混合ベクトル `z_j` を同時に得ます。
3. 先頭から順に「代表トークン一致 `a_j == a_hat_j`」かつ「アンカー項 `(1 - alpha) * E[a_j]` を除いた純ソフト成分同士のコサイン類似度 `soft_cos >= tau`」を満たす行だけを採択し、最初の不一致行 `j*` で `Verified.stops` を立てて `kv.rewindCarry` で未採用 KV と圧縮器 `carry` を巻き戻します（混合後の全ベクトル同士でコサインを取ると、`0.5 * E[a_j]` を共有するせいで 2 位以下が直交していても `0.5` 以上に底上げされてしまうため、純ソフト成分で判定するのがポイントです）。

まず同値性ゲートとして、`ALPHA=0.0` では純 DSpark と 4 ケースすべて SHA-256 が 0-byte 完全一致し、逆に `TAU=1.01` で全ドラフト行を毎回強制棄却・巻き戻しさせると、開発 6 課題（計 `1,396` `<think>` トークン）すべてで 1 行逐次の `G1` と出力 SHA-256 が 1 ビットの狂いもなく一致しました。さらにその厳密軌跡上でトークン一致（`87.5%`）した行の `soft_cos` を測ると、中央値 `p50 = 1.0000`・25% 点 `p25 = 0.9979`・10% 点 `p10 = 0.9656` と、3 層 DSpark＋Markov が 40 層本体のソフト分布を驚くほど正確に近似していました。

開発 6 課題スイープで最速かつ全問正答だった凍結構成 `S*`（`soft_cos >= 0.80, ANCHOR=1`）と、閾値を絞った比較点 `S_098`（`soft_cos >= 0.98`）を同じ 24 難問（`IOReport` SoC 電力計測つき）で評価した結果が次の表です。

| 条件 | `<think>` 内の動作 | 平均確定長 `m_bar` | `<think>` 速度 | 24 問正答数 | 総壁時計時間（正答あたり秒数） | SoC 総電力量 |
|---|---|---:|---:|:---:|---:|---:|
| `D` 純 DSpark 離散 | 離散ドラフト一括 Verify (`SOFT=0`) | 約 `3.3` | `61.42 tok/s` | `16 / 24` | `844.9 s` (`52.80 s`) | — |
| `G1` 区間厳密 Soft | 毎ステップ 40 層 1 行 Soft | `1.00` | `36.43 tok/s` | `17 / 24` | `1,281.9 s` (`75.40 s`) | — |
| `G3` 動的切替 Soft | `margin <= 2.5` のみ 1 行 Soft | — | `50.77 tok/s` | `16 / 24` | `984.2 s` (`61.51 s`) | — |
| `S_098` 投機的 Soft | Draft-Soft 一括 Verify (`tau = 0.98`) | `2.55` | `50.73 tok/s` | `16 / 24` | `962.8 s` (`60.17 s`) | `152.15 kJ` (`9.51 kJ/正答`) |
| `S*` 投機的 Soft *(凍結)* | Draft-Soft 一括 Verify (`tau = 0.80`) | `3.16` | `59.89 tok/s` | `16 / 24` | `843.0 s` (`52.69 s`) | `136.37 kJ` (`8.52 kJ/正答`) |

1. 壁時計ペナルティの完全解消: `S*`（`tau = 0.80`）は全 24 問平均で `m_bar = 3.159` トークン/ラウンド（`<think>` 速度 `59.89 tok/s`、長文多段では最大 `m_bar = 4.27`・`72.7 tok/s`）を達成し、`G1` の `1,281.9s` を `843.0s`（`-34.2%`、対 `G1` 秒/正答差の 95% CI `[-40.67s, -10.47s]`）まで縮めて、純離散 DSpark `D`（`844.9s`）と同等以上の実時間に到達しました。
2. 動的切替 `G3` の完全上位互換: `S*` は `G3` と 24 問すべての正誤が完全一致（離散 `D` が落とした数学 `math_grid_odd2x2` を正答して数学 `4/6`、CRUXEval コードトレース 5 問は `3,497` tok・`60.5s` で `D` 比 `-24.6%` トークン削減・`-22.7%` 時間短縮）した上で、総時間を `-14.4%` 有意に短縮（95% CI `[-16.55s, -4.53s]`）しました。
3. 厳格閾値 `tau = 0.98` とのパレート比較: 閾値を `0.98` まで絞っても（条件付き採択率 `80.8%`）24 問の正答集合は `16 / 24` で変わらず、`G1`（`17 / 24`）だけが通した `logic_dag_critpath`（`G1` で `2,313` tok vs 上限 `3,072` tok）は 1% 未満の連続ベクトル摂動でも 2,000 ステップ超の探索枝が伸びる境界課題であることが分かりました。

---

## 7. 追記 2：決定論的 `exact` ゲートとマルチターン・ツール対話の分離 KV キャッシュ

`S*`（`soft_cos >= 0.80`）で単発クエリの壁時計ペナルティは解消しましたが、OpenCode のようなコーディングエージェントで日常使いするには、さらに **①ビット単位の再現性（決定論性）** と **②マルチターン・ツール呼び出し時の Prompt Cache 再利用** の 2 つを解く必要がありました。

### 7.1 量子化重み一致による決定論的 `exact` ゲートと 8,192 トークン上限診断

`soft_cos` ゲートはドラフト側の連続混合ベクトル `z_hat_j` と 40 層本体の `z_j` の微小な差（コサイン類似度 `>= 0.80`）を許容して高速化するため、ドラフト有無やバッチ境界で浮動小数点の丸め経路が変わると長い思考の途中で分岐し得ます（なお長文探索での過干渉を抑えるステップ減衰 `SOFT_STEP_DECAY=1280,2048` を併用すると、`soft_cos` でも `58.5〜60.6 tok/s` のまま 24 問 `17 / 24` 正答・総電力量 `137.27 kJ` = `8.07 kJ/正答` まで改善します）。

そこで再現性が必要な用途向けに、混合確率重み `p_i` を `L = 4` 段階（`1/4` 刻み、`SOFT_LEVELS=4`）に離散化した上で、ドラフトと 40 層本体の量子化混合重みが全候補で完全一致した行のみを採択する **`TF_DSV41_SOFT_SPEC_METRIC=exact`** を追加しました。

- **100% ビット完全一致の回復**: 開発 6 課題の反復実行および `--no-drafts`（1 トークン逐次実行）との比較で、**6 / 6 課題すべて出力 SHA-256 が 1 ビットの狂いもなく完全一致**しながら、`<think>` 速度 `49.6 tok/s`（1 行逐次 `G1` `36.4 tok/s` の `+36%`）・24 問ベンチマーク `18 / 24` 正答を記録しました。あわせて `temperature = 0.6` / `1.0` サンプリング時の安全性と、`<think>` 外では INT8 `lm_head` スクリーニングを維持してオーバーヘッド 0 であることも確認しています。
- **`max_tokens = 3,072` 打ち切り効果の切り分け（`S5-1`）**: 24 問ベンチマークで `D`（`16/24`）・`S*`（`16〜17/24`）・`exact`（`18/24`）の間に見られた 1〜2 問の差（`math_grid_odd2x2` と `logic_dag_critpath`）について、出力上限を `3,072 → 8,192` トークンへ広げて再計測したところ、両課題とも全方式が自然停止して正答（`130` および `59`）に到達しました。すなわち差の正体は推論能力の崩壊ではなく、3K トークン予算内に探索木が収まるかどうかの圧縮効率の差です。

### 7.2 なぜマルチターン・ツール対話で毎回 4.7 秒の再 Prefill が起きていたか（`TF_DSV41_SOFT_CACHE_KEEP=1`）

Phase 1〜4 では、`SOFT_THINK=0`（通常の離散デコード）の Prompt Cache を連続ベクトル混合後の KV で汚染しないよう、1 回でも Soft ステップを走らせたスロットは完了後の KV 保存を抑止していました。単発の質問応答ではこれでも問題ありませんが、OpenCode のように「ファイルを読む → テストを実行する → 仮説を修正する」を何十ターンも繰り返すツール呼び出しエージェントでは、**2 ターン目以降に過去ターンの会話とツール結果全文を毎回ゼロから再 Prefill する**ことになり、わずか 18 トークンのツール返却でも毎ターン **`4.72〜4.78 秒`** の待ち時間（TTFT）が発生していました。

しかも実際に OpenAI 互換 API のマルチターン・ツール対話を追跡すると、単に保存フラグを ON にするだけではキャッシュはヒットせず、次の 3 つの問題を同時に解く必要がありました。

1. **キャッシュ名前空間の厳密分離と UAF 安全な 2 段ルックアップ**: Soft Thinking の有効設定（`K, alpha, T_soft, RMS, levels, margin, step_decay`）から 64-bit の `cacheTag` を計算して `adapter_tag` に混ぜ、ARC RAM キャッシュと `.sioq-kv` NVMe キャッシュの両方を `base_tag = 0`（`SOFT_THINK=0`）から完全隔離しました（`SOFT_THINK=0` 側への汚染ゼロ、SHA `c57eff2f2e87e775` 完全一致）。検索時はまず `soft_tag` を引き、**ミスのときだけ** `base_tag`（システムプロンプト等の共通離散プレフィックス）へフォールバックする順序にすることで、NVMe 昇格時の ARC 退避による Use-After-Free を防ぎつつ、`resumed_from_soft` フラグで状態遷移を厳密に分離しています。
2. **ツール定義 `tools_head` 内のリテラル `<think>` 誤除去バグの修正（[gilby/TensorFold#48](https://github.com/gilby/TensorFold/pull/48)）**: DeepSeek-V4.1 のチャットテンプレートは、`tools` が渡されるとシステムプロンプト（`tools_head`）の中に `"If thinking_mode is enabled (triggered by <think>), you MUST output your complete reasoning inside <think>...</think> BEFORE any tool calls..."` というリテラルの `<think>`（`128821`）・`</think>`（`128822`）トークンを埋め込みます。従来の `stripThinkingSpans` はこれをアシスタントの思考区間と誤認してシステムプロンプトの一部を削っていたため、ツール対話では `<think>` 省略後の可視履歴エイリアスが毎回ミスしていました。`<｜Assistant｜>` 直後かつ同一アシスタントターン内の `<think>...</think>` のみを除去する `stripAssistantThinkingSpans`（およびエイリアスヒット時の `resumedFn` 座標補正）を実装し、本体 `sioq` ブランチへもバグ修正 PR として送付しました。
3. **Soft 混合特有の非標準 BPE 分割を吸収する正準 BPE エイリアス（`TF_DSV41_CANON_ALIAS=1`）**: Soft Thinking 中は潜在混合の影響で、通常の離散生成では出にくい非標準の BPE 分割（例: `" Let's"` ではなく `" Let"` + `"'s"`）が `<think>` 内に現れることがあります。クライアントが次ターンで文字列として履歴を送り返すとトークナイザが正準 BPE に再符号化するため、生トークン列と一致しなくなります。そこで `TF_DSV41_CANON_ALIAS=1`（離散 `SOFT_THINK=0` 時の意図せぬ別トークン復元を防ぐためエンジン既定は `0`、ランチャでは `SOFT_CACHE_KEEP=1` と連動して `1`）を指定したとき、完全な応答（`tools.wholeCalls` 成立）に対して `tools.parse → renderProvenance → encodeMasked` を通した正準 BPE トークン列 `canon_ids` を併せて索引化しました。あわせてエイリアス復元で要求生成枠（`max_tokens`）が圧迫される場合は自動的に通常 Prefill に戻す境界保護も入れています。

レビュー修正をすべて反映した最新 `ReleaseFast` ビルド（`298cfd9ba`、M3 Ultra / 287 GiB モデル）で、長文ツール呼び出し（3 試行）と 5 ターンの OpenCode 型エージェント対話（`config.py → retry.py → tests.py` と読み進めて誤仮説を修正するシナリオ＋Turn 5 でのキャッシュ強制退避フォールバック検証）を再計測した結果が次の表です。

| 条件 | 長文 Tool 対話 (3 試行)<br>Turn 2 TTFT (18 tok 返却) | 5 ターン Agent 対話<br>Turn 2〜4 未キャッシュ差分合計 | 5 ターン平均 TTFT<br>（Turn 1〜4 総時間） | 誤仮説修正 (Turn 4)<br>＆強制退避回復 (Turn 5) |
|---|---:|---:|---:|:---:|
| `SOFT_THINK=0`（純離散 DSpark 基準） | `0.464〜0.478 s` | `249 tok` (`51 + 83 + 115`) | `0.886 s` (`24.76 s`) | PASS (`369500` / `320`) |
| `SOFT_THINK=1, SOFT_CACHE_KEEP=0`（従来） | `4.731〜4.782 s` | `757 tok` *(毎回全文再 Prefill)* | `1.361 s` (`15.05 s`) | PASS (`369500` / `320`) |
| `SOFT_THINK=1, SOFT_CACHE_KEEP=1, CANON_ALIAS=1` | `0.455〜0.462 s` (`exact`: `0.458〜0.469 s`) | `249 tok` (`51 + 83 + 115`) | `0.883 s` (`16.21 s`) | PASS (`369500` / `320`) |

`SOFT_CACHE_KEEP=1` + `CANON_ALIAS=1` により、2 ターン目以降のツール返却 TTFT は **`4.73〜4.78 秒 → 0.455〜0.469 秒`（約 10.4 倍高速化）** まで縮み、実際に GPU が計算した未キャッシュ差分トークン数も `51 + 83 + 115 = 249 tok` と **`SOFT_THINK=0` に 1 トークンの狂いもなく一致**しました。万一 8 GiB のキャッシュ上限を超えて過去ターンの Soft KV が退避（evict）された場合でも、自動的に可視トークン履歴からの離散再 Prefill にフォールバックして Turn 5（正解 `320`）まで破綻なく完走します。

---

## 8. 採否判断と運用プロファイルの使い分け

ここまでの改善で、手元のランチャ（`Makefile` / `tensorfold-dsv41.sh`）では **投機的 Soft Thinking ＋ 分離 KV キャッシュ保持（`SOFT_THINK=1 SOFT_MODE=speculative SOFT_CACHE_KEEP=1 CANON_ALIAS=1`）を常用デフォルト**に昇格させ、用途に応じて次の 4 プロファイルを切り替えられるようにしました。

- OpenCode・対話ツール常用デフォルト（`make start`）: `ANE_SHARED=1 ANE_BINARY_POINT=20 SOFT_THINK=1 SOFT_MODE=speculative SOFT_CACHE_KEEP=1 CANON_ALIAS=1`（`soft_cos >= 0.80, STEP_DECAY=1280,2048`）。`<think>` 内 `58.5〜60.6 tok/s`（24 問 `17 / 24`）と 2 ターン目以降 TTFT `0.46 s` を両立します。
- ビット完全再現（決定論性）が必要な投機的 Soft Thinking: `SOFT_SPEC_METRIC=exact SOFT_LEVELS=4` を追加（`<think>` `49.6 tok/s`、SHA-256 完全一致、24 問 `18 / 24`）。
- ドラフト近似なしの 1 行厳密 Soft Thinking: `SOFT_MODE=segment`（`G1`: `36.4 tok/s`, `17 / 24`）。
- 純離散 DSpark モード: `make start SOFT_THINK=0`（`CANON_ALIAS=0` に自動連動し、従来と 1 ビットも変わらない純離散動作）。

```sh
# 常用デフォルト起動（ANE B=20 + 投機的 Soft Thinking 約 60 tok/s + 分離 KV キャッシュ保持）
make start

# 出力 SHA-256 のビット完全再現を保証する決定論的投機モード（49.6 tok/s）
make start SOFT_SPEC_METRIC=exact SOFT_LEVELS=4

# 純離散 DSpark MTP モード
make start SOFT_THINK=0
```

### 関連 PR・リポジトリ

- 上流 PR（ツール対話 `tools_head` 内の `<think>` エイリアス保護＆`resumedFn` 修正）: [gilby/TensorFold#48](https://github.com/gilby/TensorFold/pull/48)
- 投機的 Soft Thinking ＋ 分離 Soft KV キャッシュ実装ブランチ: [forest1040/TensorFold (`feat/dsv41-speculative-soft-thinking`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-speculative-soft-thinking)
- 統合運用ブランチ（ANE Prefill + LatentLoop Soft Thinking）: [forest1040/TensorFold (`feat/dsv41-ane-latentloop`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-ane-latentloop)
- 設計書・Phase 0〜4 / Phase S0〜S5・分離 KV キャッシュレビュー・生データ・SoC 電力計測一式: [forest1040/Marlin](https://github.com/forest1040/Marlin)

---

<small>前の記事: [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/) / ハードウェア並列化編: [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/) / 常用化・全区間速度まとめ: [DeepSeek-V4.1 の投機的ソフトシンクを常用化する](/essays/deepseek-v41-speculative-soft-thinking-daily-use/)。</small>
