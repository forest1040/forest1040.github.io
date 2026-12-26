---
title: "DeepSeek-V4.1 の投機的ソフトシンクを常用化する（分離 KV キャッシュ・決定論モード・M3 Ultra 実測速度まとめ）"
description: >
  Mac Studio（M3 Ultra / 512 GiB）の TensorFold 環境で、DeepSeek-V4.1-Flash-1214 の投機的 Soft Thinking（Draft-Soft Batch Verify）を OpenCode 等のマルチターン・ツール対話でも常用デフォルトにできる状態まで仕上げた記録。分離 Soft KV キャッシュによる 2 ターン目以降 TTFT の 10 倍短縮（4.78s → 0.46s）、決定論的 exact ゲート、40 層 ANE B=20 並列 Prefill を含む最終的な効果と全区間速度を整理した。
type: "essay"
published: 2026-12-26T14:15:00+09:00
status: "stable"
featured: false
tags:
  - llm
  - inference
  - apple-silicon
  - reasoning
  - benchmark
language: "ja"
---

> この記事は [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/) および [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/) の続編・総まとめ（2026 年 12 月 26 日の常用化対応と再計測の記録）です。
> これまでの経緯は [ds4 と TensorFold の初回比較（12/15）](/essays/deepseek-v41-ds4-vs-tensorfold/)、[SiOQ v0.9.8 の再比較とバグ修正（12/23）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/)、解説書は [Local LLM Inference Lab](/books/local-llm-inference-lab/) にまとめています。

前日までの実験で、Mac Studio（Apple M3 Ultra: 80 コア GPU + 32 コア Apple Neural Engine + 512 GiB Unified Memory）上の `TensorFold-sioq` + `DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd`（本体 287 GiB + Engram 189 GiB）に対して、ハードウェア側の **40 層 GPU ∥ ANE 並列 Prefill** とアルゴリズム側の **投機的 Soft Thinking（Draft-Soft Batch Verify）** を実装しました。

ただ、前日時点では起動スクリプトのデフォルトをまだ `SOFT_THINK=0`（純離散 DSpark MTP）に留めていました。単発ベンチマークでは速度ペナルティが消えていたものの、OpenCode のようなコーディングエージェントで日常使いするには、**マルチターン・ツール呼び出し時の KV キャッシュ再計算（毎ターン約 4.7 秒の待ち時間）** と、**連続近似に伴う実行ごとの出力揺らぎ・キャッシュ境界条件** が残っていたためです。

12 月 26 日にこれらをすべて解消し、別 AI によるコードレビューと境界条件修正（`298cfd9ba`）まで経て実機ベンチマークを再取得した結果、手元の環境で投機的 Soft Thinking を常用デフォルト（`make start`）に切り替えました。この記事では「結局、投機的ソフトシンクは何にどれくらい効くのか」と「今どれくらいの速度が出ているのか」を一覧でまとめます。

---

## 1. 結論：投機的ソフトシンクの効果まとめ

一言でまとめると、投機的ソフトシンクの効果は **「追加学習なしで得られる Soft Thinking の思考圧縮メリット（コードトレース `-25%` 短縮・トークン予算内での完走率向上）を、従来の `+52%` の速度低下とツール対話時の `+4.3 秒` 再 Prefill ペナルティを両方ゼロにして常用可能にしたこと」** です。

全実験およびレビュー修正後の `ReleaseFast` ビルド（`298cfd9ba`）での定量比較は次のとおりです。

| 指標 | 純離散 DSpark<br>(`SOFT_THINK=0`) | 従来の逐次 Soft<br>(`G1`: `segment`) | 投機的 Soft (`soft_cos`)<br>*(新デフォルト)* | 投機的 Soft (`exact`, `L=4`)<br>*(ビット完全再現)* |
|---|---:|---:|---:|---:|
| `<think>` 実効速度 | `61.4 tok/s` | `36.4 tok/s` *(-41%)* | `58.5〜60.6 tok/s` | `49.6 tok/s` |
| 1 ラウンド平均確定長 `m_bar` | 約 `3.3 tok` | `1.00 tok` | `3.16 tok` | 約 `2.5 tok` |
| 24 難問 正答数 (3,072 tok 上限) | `16 / 24` (`66.7%`) | `17 / 24` (`70.8%`) | `16〜17 / 24` (`STEP_DECAY` 時 `17`) | `18 / 24` (`75.0%`) |
| 24 難問 総時間（秒 / 正答） | `844.9 s` (`52.8 s`) | `1,281.9 s` (`75.4 s`) | `843.0〜852.1 s` (`50.1〜52.7 s`) | 約 `990 s` |
| SoC 消費電力量（kJ / 正答） | 同等 | *(約 +45% 増)* | `136.4〜137.3 kJ` (`8.07〜8.52 kJ`) | — |
| コードトレース 5 問 思考長 / 時間 | `4,638 tok` / `78.3 s` | `4,235 tok` / `125.3 s` | `3,497 tok` (`-24.6%`) / `60.5 s` (`-22.7%`) | — |
| Tool Turn 2 TTFT (18 tok 返却) | `0.464〜0.478 s` | `4.7 s` *(キャッシュ無効時)* | `0.455〜0.462 s` (`KEEP=1, CANON=1`) | `0.458〜0.469 s` |
| 5 ターン Agent 総時間 (未キャッシュ差分) | `24.76 s` (`249 tok`) | — | `16.21 s` (`-34.5%`, `249 tok`) | — |
| 実行間の出力ビット再現性 | 完全一致 (`T=0`) | 完全一致 (`T=0`) | 近似（数 % の長短揺らぎあり） | 100% SHA 完全一致 |

### 効くところと限界の切り分け

1. **一番効く場面はコード追跡・状態遷移・マルチターン調査の実時間短縮**: Marlin `RMS=pre` 正規化（混合前に通常語彙 `[3, 128000)` の平均埋め込み RMS へスケールを揃える補正）付きの潜在混合により、分岐点での堂々巡りが減り、CRUXEval 難問 Python トレース 5 問では思考トークン数が `-24.6%`・実時間が `-22.7%` 短縮しました。5 ターンの誤仮説修正エージェント試験（`config.py → retry.py → tests.py`）でも、毎ターンの TTFT を離散と同じ `0.88 s`（未キャッシュ差分 `249 tok` 完全一致）に抑えた上で、各ターンの思考が早く収束した分、合計所要時間が `24.76 s → 16.21 s`（`-34.5%`）に縮んでいます。
2. **精度面の本質は「トークン予算内での収束率向上」**: `max_tokens = 3,072` では離散 `16 / 24` に対して `17〜18 / 24` と 1〜2 問多く完走しますが、上限を `8,192` トークンまで広げて診断すると、純離散 DSpark もその境界 2 問（`math_grid_odd2x2` と `logic_dag_critpath`）を自然停止で正答できました。したがって「本来解けない問題が解けるようになる」というよりは、「探索木が間延びしてトークン上限や時間切れに引っかかるのを防ぎ、短い思考で結論に着地しやすくする」のが実質的な効果です。
3. **非 Thinking や回答区間での副作用はゼロ**: 非 Thinking リクエストや `</think>` 到達後の回答区間では、自動的に INT8 `lm_head` スクリーニングと純離散 DSpark（`85〜90 tok/s`）へ戻るためオーバーヘッドは `0%` です。連続コサイン閾値（`soft_cos >= 0.80`）による実行ごとの微差を避けたい評価・デバッグ時だけ、量子化重み一致の `SOFT_SPEC_METRIC=exact`（`SOFT_LEVELS=4`）に切り替えれば、`49.6 tok/s` で `--no-drafts` と 1 ビットも違わない決定論的出力が得られます。

---

## 2. 現在の全区間実測速度（Prefill / TTFT / Decode）

常用デフォルト構成（`--parallel 2 --context 262144 --prompt-cache-gib 8 --vision` + `ANE_SHARED=1 ANE_BINARY_POINT=20` + `SOFT_THINK=1 SOFT_MODE=speculative SOFT_CACHE_KEEP=1 CANON_ALIAS=1`）で出ている実測速度の一覧です。

### 2.1 生成速度（Decode）

| 区間・タスク種別 | 実測速度 (`tok/s`) | 備考 |
|---|---:|---|
| コード・英語生成（非 Thinking / `code_256`） | `89.6〜90.1 tok/s` | 純 DSpark MTP フル稼働（オーバーヘッド 0） |
| 数学・定型回答（`</think>` 完了後の回答区間） | `80.0〜88.2 tok/s` | `</think>` 到達と同時に自動で DSpark 高速域へ復帰 |
| 日本語テキスト生成（非 Thinking / `ja_256`） | `52.4 tok/s` | 日本語トークンでの DSpark 実測値 |
| `<think>` 思考区間（投機的 Soft `soft_cos`・既定） | `58.5〜60.6 tok/s` | 24 難問平均（長文課題では最大 `72.7 tok/s`、`T=0.6` 時 `53.4〜59.9 tok/s`） |
| `<think>` 思考区間（決定論的 `exact`, `L=4`） | `49.6 tok/s` | ビット完全再現モード時（`T=0.6` 時 `47.9 tok/s`） |
| *(参考)* `<think>` 純離散 (`SOFT_THINK=0`) / 逐次 (`G1`) | `61.4 tok/s` / `36.4 tok/s` | 投機的 Soft は逐次比 約 1.65 倍、純離散の 約 95〜99% の速度 |

### 2.2 読込速度（Prefill / 初回トークン待ち時間 TTFT）

| 文脈長・キャッシュ状態 | Prefill 速度 / TTFT | 備考 |
|---|---:|---|
| 32K 新規長文（`42,336 tok`, `niah_32k`） | `1,008.8 tok/s`（TTFT `41.97 s`） | GPU Routed ∥ 40 層 ANE Shared 並列（GPU 単独 `935.9 tok/s`、SoC 電力 `-5.5%`） |
| 16K〜20K 新規長文（`20,697 tok`） | `941.8 tok/s`（TTFT `21.98 s`） | 4 段改正規則推論課題での実測 |
| 8K 新規長文（`10,479 tok`, `niah_8k`） | `871.4〜913.7 tok/s`（TTFT `11.47〜12.03 s`） | 単発ウォーム〜交互 10 回中央値 |
| 4K 新規長文（`5,283 tok`, `niah_4k`） | `790.3 tok/s`（TTFT `6.69 s`） | GPU 単独 `736.6 tok/s` 比 `+7.3%` |
| ツール対話 2 ターン目以降（新規 18 tok 返却） | TTFT `0.455〜0.462 s` | 前ターン 1.6K〜3K `<think>` 込みキャッシュヒット（未保持時 `4.78 s`） |
| 5 ターン Agent 対話（新規 50〜115 tok/ターン） | 平均 TTFT `0.883 s` | OpenCode 型ファイル読込ループ（未キャッシュ差分合計 `249 tok`） |
| 同一プレフィックス完全ヒット（10K tok） | TTFT `0.010 s`（約 10 ms） | 保存済み `logits` 即時返却 |

体感としては、**「新規の 32K 長文読込は `1,008 tok/s`、2 ターン目以降のツール応答出し始めは `0.45〜0.88 秒`、思考中は約 `60 tok/s`、最終回答・コード出力は `85〜90 tok/s`」** で一貫して動きます。

---

## 3. 常用化のために潰した 3 つの技術課題

今回の常用昇格にあたり、単発ベンチマークから本番マルチターン運用へ橋渡しする過程で次の 3 点を仕上げました。

### 3.1 マルチターン・ツール対話の分離 Soft KV キャッシュ（`SOFT_CACHE_KEEP=1` + `CANON_ALIAS=1`）

当初は `SOFT_THINK=0` 側のキャッシュを連続混合 KV で汚さないよう、Soft ステップを実行したスロットの完了後 KV 保存を止めていました。しかしこれだとツール呼び出しエージェントで 2 ターン目以降に毎回会話全文の再 Prefill（`4.73〜4.78 秒`）が走ります。実際に OpenAI 互換 API でキャッシュを 100% ヒットさせ、かつ境界条件で破綻させないために次の対策を組み合わせました。

- **名前空間の厳密分離と 2 段検索**: Soft 設定群から 64-bit の `cacheTag` を生成して `adapter_tag` に合成し、RAM（ARC）と NVMe（`.sioq-kv`）の両方で `SOFT_THINK=0`（`base_tag = 0`）から完全隔離しました（汚染ゼロ、離散出力 SHA `c57eff2f2e87e775` 完全一致）。KV Export とディスク `radix v2` キャッシュには物理トークン列の離散状態のみを保存し、またエイリアス復元で要求生成枠（`max_tokens`）が不足する場合は通常 Prefill に自動復帰させています。
- **ツール定義 `tools_head` 内のリテラル `<think>` 保護（[gilby/TensorFold#48](https://github.com/gilby/TensorFold/pull/48)）**: ツール付きリクエストではシステムプロンプト（`tools_head`）の説明文中にリテラルの `<think>` / `</think>` トークンが入るため、従来の `stripThinkingSpans` がシステムプロンプトの一部を誤って削り、`<think>` 省略エイリアスが毎回ミスしていました。`<｜Assistant｜>` 直後かつ同一ターン内の思考のみを除去する `stripAssistantThinkingSpans` と `resumedFn` の座標補正を実装し、上流 `sioq` ブランチにも修正 PR を送りました。
- **非標準 BPE 分割の正準化（`TF_DSV41_CANON_ALIAS=1`）**: Soft 混合中は `<think>` 内で通常と異なる BPE 分割が出ることがあり、クライアントが文字列として送り返す次ターン履歴とトークン ID がずれるため、保存時に完全な応答（`tools.wholeCalls`）を再符号化した正準 BPE キー `canon_ids` を併用できるようにしました（`SOFT_THINK=0` では `CANON_ALIAS=0` に連動して厳密トークン一致を維持）。

### 3.2 ANE `ANEBinaryPoint`（`Q12.20`）検証と失敗時完全巻き戻し

- **`ANEBinaryPoint` 4 層検証（[paoloanzn/ane-native#26](https://github.com/paoloanzn/ane-native/pull/26)）**: `_ANEInMemoryModelDescriptor` の 32-bit 固定小数点累算器オプション `ANEBinaryPoint` を実チェックポイント 4 層（Layer 2 / 14 / 20 / 39、直列エンコーダ計測）で検証しました。既定値 `B = 16`（`Q16.16`）に対して `B = 20`（`Q12.20`, 範囲 `±2,048`）は最終層 Layer 39 の部分和ピーク `36.892` にも `55.5 倍` の余裕を持ち、速度ペナルティなしで全 4 層の対非量子化 `float64` RMSE を `0.3〜5.9%` 単調改善します（なお ANE は Metal の `act_quant` を省いて FP16 で計算するため、`act_quant` 込み基準に対しては近似オフロードとなります）。また `1×1 conv` 表現は `matmul` とビット完全一致のままコンパイルが約 `4.7〜5.3 倍` 高速でした。
- **Metal 3/4 両対応ハンドオフと完全 `Rewind`**: イベント通知・待機をエンコーダ境界外（`Chunk.handOff`）に整理して Metal 3 / Metal 4 両キューで動作させるとともに、万一チャンク途中で ANE 評価が失敗した際も `window / carry / sink` をチャンク開始前へ完全復元（`prompt_rewind.zig`）して Metal で再実行する構造にしました（退避込みでも `niah_32k` `1,008.8 tok/s` を維持）。

### 3.3 `lm_head` INT8 スクリーニングの境界修正

マルチスロット検証で 16 行を超える Verify 窓が来た際の 16 行分割ループ化と、`logprobs` リクエスト時に INT8 スクリーニングではなくフル BF16 `lm_head` から正確な対数確率を計算する修正もあわせて入れています。

---

## 4. 現在の起動プロファイル

普段の OpenCode・対話利用は引数なしの `make start` で投機的 Soft Thinking ＋ 分離 KV キャッシュ ＋ 40 層 ANE `B=20` が立ち上がり、用途に応じて 1 行で切り替えられます。

```sh
# 常用デフォルト（ANE B=20 + 投機的 Soft Thinking 約 60 tok/s + 分離 KV キャッシュ保持）
make start

# 出力 SHA-256 のビット完全再現が必要な評価・デバッグ時（49.6 tok/s）
make start SOFT_SPEC_METRIC=exact SOFT_LEVELS=4

# 従来の純離散 DSpark MTP モード（CANON_ALIAS=0 自動連動）
make start SOFT_THINK=0
```

### 関連 PR・リポジトリ

- 上流 PR（ツール対話 `tools_head` 内の `<think>` エイリアス保護＆`resumedFn` 修正）: [gilby/TensorFold#48](https://github.com/gilby/TensorFold/pull/48)
- 上流 PR（40 層 ANE Prefill Shared Expert 並列オフロード）: [gilby/TensorFold#47](https://github.com/gilby/TensorFold/pull/47)
- 上流 PR（サンプリング・Tree 検証時の `logprobs` 修正）: [gilby/TensorFold#46](https://github.com/gilby/TensorFold/pull/46)
- 実装ブランチ（ANE Prefill + 投機的 Soft Thinking + 分離 Soft KV キャッシュ）: [forest1040/TensorFold (`feat/dsv41-speculative-soft-thinking`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-speculative-soft-thinking)
- 解説書（第 13 章・検算スクリプト `examples/ane_and_soft_thinking.py`）: [forest1040/local-llm-inference-lab](https://github.com/forest1040/local-llm-inference-lab)

---

<small>前の記事: [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/) / [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/)。</small>
