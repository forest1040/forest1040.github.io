---
title: "DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する（1,008 tok/s 到達と LatentLoop 検証）"
description: >
  Mac Studio（M3 Ultra / 512 GiB）の TensorFold 環境で、80 コア GPU の Routed Experts と 32 コア Apple Neural Engine の Shared Expert を 40 層並列化し、32K Prefill で 1,008.7 tok/s（時間 -7.2%、SoC 消費電力量 -5.5%）を確認した記録。あわせて潜在空間 CoT（Soft Thinking + Marlin RMS 整合）の 24 問対比較と 2×2 直交実験もまとめた。
type: "essay"
published: 2026-12-25T18:35:00+09:00
updated: 2026-12-26T13:45:00+09:00
status: "stable"
featured: false
tags:
  - llm
  - inference
  - apple-silicon
  - benchmark
language: "ja"
---

> この記事は [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/) および [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/) の続き（2026 年 12 月 25 日のハードウェア並列化と統合評価の記録）です。
> 初回の比較は [DeepSeek-V4.1-Flash-1214 を M3 Ultra で実測比較する（ds4 と TensorFold）](/essays/deepseek-v41-ds4-vs-tensorfold/)、自律コーディング評価は [ローカル LLM に量子誤り訂正の「距離 2 バグ」を直させてみた](/essays/local-llm-ftqc-d2-to-d3/) にまとめています。

Mac Studio（Apple M3 Ultra: 80 コア GPU + 32 コア Apple Neural Engine + 512 GiB Unified Memory）で `DeepSeek-V4.1-Flash-1214`（`SiOQ-L0-msimd` + Engram + DSpark MTP）を動かすと、80 コアの GPU がフル稼働している間、隣の 32 コア Apple Neural Engine（ANE）は消費エネルギー `0.0 mJ` で遊んでいます。

今回は 2 つの独立した改善を試し、それぞれ速度・品質・SoC 電力量（`IOReport` 実測）で採算が合うかを確かめました。

1. ハードウェア側の並列化: Prefill 中に各層の Routed Experts（384 個中上位 6 個）を 80 コア GPU で回しながら、同時に Shared Expert（密 FFN）を 32 コア ANE で並列実行する 40 層オフロード（`TF_DSV41_ANE_SHARED=1`）。
2. 推論アルゴリズム側の実験: 追加学習なしで `<think>...</think>` 区間の上位候補トークン埋め込みを確率混合して次ステップへ渡す LatentLoop（Soft Thinking + Marlin 系 RMS ノルム整合）。

先に結論を書くと、Prefill の GPU ∥ ANE 40 層並列化は交互 10 回 A/B 計測で 4K〜32K 文脈の所要時間を 6.8〜7.2% 短縮し、32K Prefill で `935.9 → 1,008.7 tok/s` に到達しました。同時に SoC 総電力量も 5.0〜5.5% 減っています（32K で GPU が `-539.7 J` 減り、ANE の増加は `+45.95 J`）。一方で 1〜16 行の Decode や DSpark MTP ドラフタの ANE 移植は、ANE ハードウェアの最小空間幅制約（`s >= 32`）と重み帯域差のため 2.5〜4.4 倍遅くなることも実測で確認し、対象から外しました。

LatentLoop（`K=8, alpha=0.50, RMS=pre`）は 5 分野 24 問の難問ベンチマークで正答率が `16/24 → 17/24`（`+4.17%`、1 勝 0 敗）に上がり、完走問題の思考トークン数も縮みましたが、DSpark MTP（`61〜90 tok/s`）との速度差が大きく、普段使いの既定設定は純 DSpark + ANE Prefill（正答 1 件あたり `52.8 秒`）が最も効率的でした。

---

## 1. 事前計測：どの演算なら ANE で採算が合うか

実装に入る前に、`macOS 26.7.1` 上の TensorFold（`sioq` ブランチ）で Prefill・通常 Decode・DSpark MTP の時間と電力を分解しました。SoC 電力は `libIOReport.dylib` の `Energy Model` チャネルから M3 Ultra 両ダイ（`DIE_0` / `DIE_1`）の CPU・GPU・ANE・DRAM・メモリコントローラ電力量を直接取得しています（システム待機時 `3.17 W`、287 GiB モデル常駐待機時 `3.32 W`）。

1. DSpark MTP ドラフト生成が全体時間に占める割合は 8.5〜9.3% しかない。`TF_DSV41_ROUND_PROF=1` で 251 ラウンドを分解すると、3〜4 行検証時の 1 ラウンド中央値 `42.84 ms` のうち `41.24 ms` は 40 層本体の Verify であり、DSpark ドラフタの GPU 時間（`chain_gpu`）は中央値 `4.23 ms` でした。なお Plain（`--no-drafts`, `36.6 tok/s`, `3.61 J/tok`）に対する DSpark（`88.2 tok/s`, `2.06 J/tok`）の省エネ率は `-43.1%` に達します。
2. 1〜16 行の Decode では Shared Expert がわずか約 `33 µs/層` で、前後演算と融合済み。1 行 Decode の 1 層 `717 µs` のうち、Shared Expert（FP8 `w1/w3/w2`）は実効 `707〜750 GB/s` で約 `33 µs` で終わり、末尾も Routed combine・Shared 加算・`hc_post`・次層 `hc_pre`・`rmsnorm`・`act_quant` を 1 つにまとめた `combpostPrenorm`（`10.1 µs`）に融合されています。
3. 大バッチ Prefill（128〜4,096 行）では MoE が非融合で、Shared Expert がチャンクあたり数百ミリ秒を占める。Layer 2 の 2,048 行チャンク（1 層 `113.75 ms`）では、Attention + Indexer が `49.24 ms`、Routed Experts が `54.94 ms`、Shared Expert が `8.11 ms`（40 層で約 `324 ms`、4,096 行チャンクで約 `650 ms`）でした。しかも Prefill 側では Routed 出力 `yr` と Shared 出力 `sout` が別バッファに書かれ、末尾の `mout = bf16(yr + sout)` だけで合流しています。

```text
Prefill MoE 入力 hn2 [rows, 5120]
  ├─ 80 コア Metal GPU : gate_w → route → 384 Routed Experts (約 55 ms / 2048 行) ──┐
  └─ 32 コア ANE       : Shared Expert FFN (約 14.7 ms / 2048 行、裏で並列実行)   ──┴─ 加算 → 次層
```

GPU が 384 個の Routed Experts を約 `55 ms` かけて処理している裏で、遊んでいる 32 コア ANE に Shared Expert（約 `14.7 ms`）を逃がせば、融合を解くペナルティなしで GPU 側の Shared Expert 時間を隠蔽できます。

---

## 2. 単体試作（Stage C）で分かった 3 つの技術仕様

Google の LiteRT Core AI 経路は `macOS 27` 以降と Python 3.14 を前提としていますが、`macOS 26.7.1` でも `AppleNeuralEngine.framework` の `_ANEInMemoryModel` と共有メモリ `IOSurface`、`MTLSharedEvent` を使えば Zig からゼロコピー共有で ANE を直接駆動できます。Layer 2 の実重みと実隠れ状態で単体ベンチマーク（`ane_bench_real.zig`）を作って測ったところ、次の 3 点が分かりました。

### 2.1 SiOQ FP8 重みから IEEE FP16 への変換は 3,538 万要素すべて誤差ゼロ

ANE の演算型は IEEE FP16（指数 5 bit・仮数 10 bit）です。一方、SiOQ の Shared Expert 重みは `E4M3`（仮数 3 bit）× 32 要素ブロック `E8M0`（2 のべき乗スケール）で格納されています。Layer 2 の Shared Expert 全 `35,389,440` パラメータ（`3 × 2304 × 5120`）を検査したところ、`FP8 → FP16` 変換で丸め誤差が生じる要素は `0 / 35,389,440`（`max_abs_err = 0.0`）でした。

FP16 で懸念される中間活性化のオーバーフロー（`> 65,504`）についても、DeepSeek-V4.1 はアーキテクチャ仕様として `swiglu_limit = 10.0`（Clamped-SwiGLU: `g <= 10`, `-10 <= u <= 10`）を持つため、`silu(g) * u` の値域が `[-100, +100]` に厳密に収まります。このクランプを MIL `program(1.3)` の `clip` 演算として ANE グラフに組み込んだ結果、オーバーフローなしで計算でき、Layer 2 を ANE に替えた際の実 `lm_head`（129,280 語彙）での Metal との Top-1 一致率は `127 / 128 (99.2%)` でした。なお ANE 経路は Metal が行う入力活性化の FP8 量子化（`act_quant`）を省いて FP16 で評価するため、`act_quant` を含む `float64` 基準計算に対する Layer 2 の相対 L2 誤差は Metal `0.0017` に対して ANE `0.0748` となり、ビット単位では一致しない近似オフロードになります。

さらに翌日、[paoloanzn/ane-native#26](https://github.com/paoloanzn/ane-native/pull/26) で報告された `_ANEInMemoryModelDescriptor` の非公開コンパイラオプション `ANEBinaryPoint`（ANE 内部の 32-bit 符号付き固定小数点アキュムレータの小数ビット位置 `B`、表現範囲 `±2^(31 - B)`）を、実チェックポイントの 4 層（Layer 2 / 14 / 20 / 39、乱数残差から生成した `128 × 5120` 入力・各層 `163,840` 出力要素、直列エンコーダで計測）で実測検証しました。

| 層 (`163,840` 要素/層) | 部分和ピーク `max \|y_partial\|` | Metal SiOQ FP8 (`act_quant`)<br>対非量子化 `float64` `rel_L2` | ANE 既定 (`B = 16`, `Q16.16`)<br>対非量子化 `float64` RMSE (`rel_L2`) | ANE `B = 20` (`Q12.20`, `±2,048`)<br>対非量子化 `float64` RMSE (対 `B=16`) | 実 `lm_head`<br>Top-1 一致率 |
|---|---:|---:|---:|---:|---:|
| Layer 2（初期層） | `0.235` | `0.04281` | `0.000992` (`0.06062`) | `0.000933` (`-5.9%`, `0.05706`) | `127 / 128` |
| Layer 14（Engram 直後） | `0.852` | `0.04356` | `0.001680` (`0.03831`) | `0.001653` (`-1.6%`, `0.03769`) | `127 / 128` |
| Layer 20（中間層） | `0.368` | `0.04426` | `0.002047` (`0.03602`) | `0.002027` (`-1.0%`, `0.03567`) | `126 / 128` |
| Layer 39（最終層） | `36.892` | `0.03920` | `0.003880` (`0.01103`) | `0.003867` (`-0.3%`, `0.01099`) | `126 / 128` |

この追加検証から次の 3 点が確認でき、既定設定を `TF_DSV41_ANE_BINARY_POINT=20`（`Q12.20`）に更新しました。

- `_ANECompiler` の未指定時デフォルトは `B = 16`（`Q16.16`）と全 4 層・`655,360` 要素で `100.0%` ビット完全一致し、また `1×1 conv` 表現は `matmul` 表現と出力ビットが完全一致したままコンパイル時間が **5.3 倍高速**（`137〜149 ms` vs `651〜671 ms`）でした。
- `B` の有効範囲は `[4, 31]` であり、振幅が最も大きい最終層 Layer 39（`max |y_partial| = 36.892`）でも `B = 20`（`Q12.20`、飽和上限 `±2,048`）なら **55.5 倍のヘッドルーム**を保ったまま小数精度を 4 bit 引き上げられ、評価速度ペナルティなしで 4 層すべてにおいて `B = 16` より RMSE が `0.3〜5.9%` 単調減少しました。
- 非量子化 `float64` を基準とした場合、初期層 Layer 2 では Metal の誤差が小さく、Layer 14 / 20 / 39 では `act_quant` を省く ANE FP16 の誤差が小さくなります（Layer 39 で約 `1 / 3.6`）。

### 2.2 ANE ハードウェアの最小空間幅 `s >= 32` 制約

`_ANECompiler` 自体は、`1×1 conv` の空間幅 `s = 1` や `s = 16`（`tensor<fp16, [1, 5120, 1, s]>`）でもエラーなくコンパイルを通します。しかし実機で `ANEProgramProcessRequestDirect()` を呼ぶと、`s = 1` と `s = 16` は実行時に `status=0x1d (Program Inference error)` でハードウェアから拒否されました。

| 空間幅 `s` | コンパイル | M3 Ultra ANE 1 層評価時間 (中央値) | 実効演算性能 |
|---:|:---:|---:|---:|
| `s = 1` / `16` | 成功 | 実行時拒否 (`status=0x1d`) | — |
| `s = 32` | 成功 | `984.0 µs`（最小 `796 µs`） | `2.30 TFLOPS` |
| `s = 64` | 成功 | `829.0 µs`（最小 `786 µs`） | `5.46 TFLOPS` |
| `s = 128` | 成功 | `867.0 µs`（2,000 回連続平均 `842.8 µs`） | `10.45〜10.76 TFLOPS` |

最小有効幅 `s = 32` でも 1 回約 `0.8〜1.0 ms` かかるため、1〜16 行の Decode MoE（Metal `476 µs` vs Hybrid `1,197 µs`）や DSpark `main_proj` `15360 → 5120`（Metal FP8 `346 µs` vs ANE `1,512 µs`）では ANE 側が遅くなります。逆に `s = 128` スライスを並べる大バッチ Prefill（512〜2,048 行）では、同じ復元済み BF16 重みの Metal 実行（2,048 行で `20.45 ms`）より ANE（E2E `14.70 ms`: pack `0.35 ms` + eval `13.90 ms` + unpack `0.45 ms`）の方が 28% 速く、1 層並列テストでも 2,048 行 MoE 区間が `63.91 ms → 56.63 ms`（`-7.28 ms/層` = `-11.4%`）に縮みました。

また `s = 128` を 2,000 回連続実行（`1.6856 秒`）した際の `IOReport` 実測値は `ane_mj = 12,873.0 mJ`（`gpu_mj = 212.1 mJ`）で、2,048 行（16 スライス）あたりの演算エネルギーは ANE シリコン単体で `103 mJ`、GPU FP8 実行時の約 `1,310 mJ` と比べて約 12.7 倍のエネルギー効率でした。

### 2.3 Metal 4 (`MTL4CommandQueue`) のキュー境界イベント待機への対応

`macOS 26` 以降で既定有効になる Metal 4（`MTL4CommandQueue`）では、コマンドバッファに対する `waitFor(shared_event, val)` がエンコーダ間ではなくコマンドバッファのコミット前（キュー境界）で評価されます。そのため GPU の Routed Experts と ANE 完了待ちを同じコマンドバッファに入れると、GPU 側の起動自体が ANE 完了まで直列待機してしまいます。

そこで `ane_shared.zig` と `prompt_chunk.zig`（エンコーダ境界ハンドオフ `Chunk.handOff` で Metal 3 / Metal 4 両対応）で各層を 3 つのコマンドバッファに分けました。

1. CB 1: Attention と `ffn_in` に続けて `hn2` を `IOSurface` FP16 平面へパックし、エンコーダ終了後のコミット境界で `signal(sig_in)` を立てて ANE ワーカースレッドを起動する。
2. CB 2（待機イベントなし）: GPU 全コアで `gate_w + route + expertsMma` を即座に実行し、裏の ANE と同時並行で進める（M3 Ultra では不要になった `actqRows` も省略）。
3. CB 3（エンコーダ開始前の `waitFor(sig_out)` 付き）: ANE 完了イベントを受けて `dsv41_ane_join` カーネル 1 回で `mout = bf16(yr + bf16(ane_plane))` を合成し、`hc_post` へ渡す。

初期化失敗時は自動で通常の Metal 経路へフォールバックし、万一チャンク実行途中で ANE 評価エラーが起きた場合もチャンク開始前の `window / carry / sink` 状態（`prompt_rewind.zig`）を完全復元してそのチャンクを Metal で再実行する安全設計にしています（退避コピー込みでも `niah_32k` は `41.966 s` = `1,008.8 tok/s` を維持）。

---

## 3. 40 層 ANE 並列オフロードの本評価（交互 10 回 A/B・品質・運用条件）

40 層分の ANE プログラム（`2,700.0 MiB` FP16 重み、最大 4,096 行 = `32 × 128` スライス対応）のビルド時間は、初回コンパイル時が `3.57 秒`、2 回目以降のキャッシュロード時が `0.61〜0.62 秒`（常駐メモリ増分 `+3.17 GiB`）でした。

熱とキャッシュの偏りを除くため、`Metal`（5 回）→ `Metal+ANE`（5 回）→ `Metal`（5 回）→ `Metal+ANE`（5 回）の計 10 回交互ブロックで計測した結果（中央値と IQR）は次のとおりです。

| ケース (`Prompt` / `Gen` tok) | `Metal` TTFT 中央値 (IQR) | `Metal+ANE` TTFT 中央値 (IQR) | Prefill 速度 (`Metal` → `ANE`) | `Metal` 総電力量 (GPU) | `Metal+ANE` 総電力量 (GPU / ANE) | 時間 / 電力変化 |
|---|---:|---:|---:|---:|---:|---:|
| `code_256` (`53` / `256`, N=10) | `0.564 s` (`0.004`) | `0.566 s` (`0.007`) | *(128 行未満スキップ、生成 `90.1 tok/s`)* | `541.2 J` (`295.9 J`) | `544.4 J` (`297.8 J` / `0.0 J`) | 同等・出力完全一致 |
| `math_256` (`107` / `256`, N=10) | `0.786 s` (`0.004`) | `0.786 s` (`0.003`) | *(128 行未満スキップ、生成 `83.7 tok/s`)* | `622.7 J` (`348.3 J`) | `625.6 J` (`350.7 J` / `0.0 J`) | 同等・出力完全一致 |
| `ja_256` (`58` / `256`, N=10) | `0.503 s` (`0.003`) | `0.503 s` (`0.002`) | *(128 行未満スキップ、生成 `52.4 tok/s`)* | `791.5 J` (`413.1 J`) | `791.7 J` (`414.3 J` / `0.0 J`) | 同等・出力完全一致 |
| `think_384` (`63` / `384`, N=10) | `0.630 s` (`0.002`) | `0.632 s` (`0.002`) | *(128 行未満スキップ、生成 `71.7 tok/s`)* | `928.8 J` (`507.7 J`) | `931.9 J` (`510.9 J` / `0.0 J`) | 同等・出力完全一致 |
| `niah_4k` (`5,283` / `4`, N=10) | `7.172 s` (`0.038`) | `6.685 s` (`0.040`) | `736.6 → 790.3 tok/s` (`+7.28%`) | `1,517.4 J` (`1,197.8 J`) | `1,441.6 J` (`1,120.3 J` / `6.93 J`) | 時間 `-6.79%` / 電力 `-5.00%` |
| `niah_8k` (`10,479` / `4`, N=10) | `12.342 s` (`0.005`) | `11.469 s` (`0.022`) | `849.1 → 913.7 tok/s` (`+7.61%`) | `2,580.1 J` (`2,094.2 J`) | `2,446.2 J` (`1,955.4 J` / `12.36 J`) | 時間 `-7.07%` / 電力 `-5.19%` |
| `niah_32k` (`42,336` / `4`) | `45.235 s` (`0.004`) | `41.972 s` (`0.026`) | `935.9 → 1,008.7 tok/s` (`+7.78%`) | `9,506.1 J` (`7,763.8 J`) | `8,984.5 J` (`7,224.0 J` / `45.95 J`) | 時間 `-7.22%` / 電力 `-5.49%` |

`niah_32k` では ANE が `45.95 J` で 40 層分の Shared Expert を処理した結果、GPU エネルギーが `539.7 J` 減り、SoC 全体で `521.6 J`（`-5.49%`）の削減と `1,008.7 tok/s` 到達を同時に達成しています。

品質・機能および本番運用設定（`--parallel 2 --context 262144 --prompt-cache-gib 8 --vision`）での確認結果も問題ありませんでした。

- 長文検索: `niah_8k` の needle 先頭（10%）・中間（50%）・末尾（90%）の 3 条件および `niah_32k` すべて PASS（SHA-256 完全一致、長文検索 4 課題の総 J / 正解数は `4,330.8 → 4,092.4 J/正解` で `-5.50%`）。
- 構造化出力と `logprobs`: 2,000 トークン超の ANE Prefill 後に `json_schema`（strict）および初回・継続 `logprobs`（サンプリング・Tree 検証時の `logprobs` 順序バグもあわせて修正し [gilby/TensorFold#46](https://github.com/gilby/TensorFold/pull/46) として送付）がすべて PASS。
- 並列セッション・キャッシュ・画像入力: 2 セッション同時 8K クエリ（両方 PASS、`ANE = 24.65 J`）、直後の再クエリでの Prompt Cache ヒット（`10,471 / 10,471 tok`, `TTFT = 0.0099 s`）、512×512 画像＋テキスト入力（`ANE = 3.18 J`, PASS）、ピーク wired `308.33 GiB / 512 GiB`。

---

## 4. LatentLoop（Soft Thinking + Marlin RMS 整合）の 24 問検証

もう 1 つのテーマとして、`<think>...</think>` の推論ステップ中に通常語彙（特別・制御トークンを除外した `[3, 128000)`）の上位 `K = 8` 候補の埋め込みベクトルを確率混合して 4 ストリーム mHC へ注入する LatentLoop を検証しました。Engram L1/L14 の 4-gram ハッシュ参照には代表トークン ID をそのまま渡す構造のため、189 GiB の Engram 経路を壊さずに連続ベクトルを注入できます。

開発分割スイープで重要だったのは Marlin 系の RMS スケール整合です。複数の埋め込みベクトルをそのまま凸結合（`RMS=none`）するとベクトル同士の打ち消し合いでノルムが縮み、思考トークン数が `1,473 → 1,513` と逆に増えました。通常語彙全体の平均埋め込み RMS に事前正規化してから混合する `RMS=pre`（`K=8, alpha=0.50, T_soft=1.0`）を入れると、`1,396` トークン（`-5.2%`、早期終了ゲート併用で `-8.3%`）へ短縮しました。

この凍結設定を使い、`<think>` 内のみ Soft 混合を行って `</think>` 到達時に DSpark MTP へ自動再同期する区間切替 `G1` と、不確実な分岐ステップ（`margin <= 2.5`）のみ動的に Soft 混合を挿む `G3` を、純 DSpark ベースライン `D` と 5 分野 24 問で対比較しました。

| タスク分野（問題数） | `D` 純 DSpark 離散 | `G1` 区間 Soft + `RMS=pre` | `G3` 動的 Soft (`margin<=2.5`) | 観察結果 |
|---|:---:|:---:|:---:|---|
| 1. コンテスト数学・組合せ (6) | `3 / 6` | `4 / 6` | `4 / 6` | 2 値行列不変量問題 `math_grid_odd2x2` を `G1`・`G3` のみ正答（`G3` は `46.6s` で完走） |
| 2. 多段論理・非可換状態追跡 (5) | `4 / 5` (`7,911` tok) | `4 / 5` (`7,398` tok, `-6.5%`) | `3 / 5` (`8,283` tok) | `G1` が正答数を保ったまま思考トークン数を `-6.5%` 短縮 |
| 3. CRUXEval 難問 Python トレース (5) | `5 / 5` (`4,638` tok) | `5 / 5` (`4,235` tok, `-8.7%`) | `5 / 5` (`4,423` tok) | `lru_mut_key` で `G1` が思考長 `-26.5%`、`G3` は実時間も `23.0s → 18.4s`（`-20%`） |
| 4. 1-shot 実コードバグ修正 (4) | `0 / 4` *(上限打切)* | `0 / 4` *(上限打切)* | `0 / 4` *(上限打切)* | 対話ツールなしの 3K〜4K 上限では全条件とも `<think>` 内で上限到達 |
| 5. 16K〜32K 長文多段・逆順ポインタ (4) | `4 / 4` | `4 / 4` | `4 / 4` | 32K 4 段逆順ポインタ追跡を含め全条件満点（CSA2 疎 Attention への悪影響なし） |
| 合計 (24 問) / 正答 1 件あたり秒数 | `16 / 24 (66.7%)`<br>`52.8 s / 正答` | `17 / 24 (70.8%, +4.2%)`<br>`75.4 s / 正答` *(1 勝 0 敗)* | `16 / 24 (66.7%)`<br>`61.5 s / 正答` *(1 勝 1 敗)* | 精度最高は `G1`（対 `D` 95% CI `[0.0%, +12.5%]`）、時間効率最高は `D` |

---

## 5. `ANE Prefill` × `LatentLoop` の 2×2 直交比較と運用設定

最後に両機能を統合ブランチ（`feat/dsv41-ane-latentloop`）へまとめ、20,697 トークンの長文 4 段改正規則推論課題（`longctx_16k_4hop_amend`、正解 `952`）で 2×2 の直交実験を行いました。

| 条件 (`ANE` × `SOFT_THINK`) | 正誤 | Prefill TTFT (速度) | `<think>` トークン (時間) | 総所要時間 | SoC 総電力量 (`ANE` 消費) |
|---|:---:|---:|---:|---:|---:|
| `ANE=0, SOFT=0`（従来 Metal + DSpark） | PASS (`952`) | `23.599 s` (`877.0 tok/s`) | `260 tok` (`3.47 s`) | `27.13 s` | `5,269.9 J` (`0.0 J`) |
| `ANE=1, SOFT=0`（新既定: ANE + DSpark） | PASS (`952`) | `21.995 s` (`941.0 tok/s`) | `266 tok` (`3.75 s`) | `25.82 s` | `5,076.6 J` (`22.96 J`) |
| `ANE=0, SOFT=1`（Metal + LatentLoop `G1`） | PASS (`952`) | `23.585 s` (`877.6 tok/s`) | `257 tok` (`7.23 s`) | `30.88 s` | `5,679.4 J` (`0.0 J`) |
| `ANE=1, SOFT=1`（ANE + LatentLoop `G1`） | PASS (`952`) | `21.976 s` (`941.8 tok/s`) | `274 tok` (`7.71 s`) | `29.76 s` | `5,510.3 J` (`23.01 J`) |

`ANE=1` は `SOFT_THINK` の有無と無関係に 20.7K トークンの Prefill を約 `1.62 秒`（`-6.8%`）短縮し、電力量を `169〜193 J` 減らしています。一方 `SOFT_THINK=1` は Prefill に一切触れず（`23.599 s` vs `23.585 s`）、`<think>` 区間のみを切り替えています。

この結果から、手元の運用設定は次のように整理しました。

- 普段使い・長文処理の保守的デフォルト: `TF_DSV41_ANE_SHARED=1`（`MIN_ROWS=128`, `ANE_BINARY_POINT=20`）+ DSpark MTP + `TF_DSV41_SOFT_THINK=0`。短文生成の `71〜90 tok/s` をそのまま維持しつつ、長文読込だけを常時約 7% 高速・5% 省電力（32K で `1,000 tok/s` 超）にします。
- OpenCode エージェントや難問推論向けの Soft Thinking オプション: 速度犠牲ゼロ（`<think>` 約 `60 tok/s`）の投機的 Soft Thinking に加え、ビット完全再現の `SOFT_SPEC_METRIC=exact`（`SOFT_LEVELS=4`, `49.6 tok/s`）およびマルチターン・ツール対話の 2 ターン目以降 TTFT を `4.78 s → 0.45 s` に短縮する分離 KV キャッシュ（`TF_DSV41_SOFT_CACHE_KEEP=1`）まで実装しました（詳細は[推論アルゴリズム編 §6〜§7](/essays/deepseek-v41-soft-thinking-latentloop/)）。

---

## 6. 関連 PR・リポジトリ

- 上流 PR（ツール対話 `tools_head` 内の `<think>` エイリアス保護＆`resumedFn` 修正）: [gilby/TensorFold#48](https://github.com/gilby/TensorFold/pull/48)
- 上流 PR（40 層 ANE Prefill Shared Expert 並列オフロード）: [gilby/TensorFold#47](https://github.com/gilby/TensorFold/pull/47)
- 上流 PR（サンプリング・Tree 検証時の `logprobs` 修正）: [gilby/TensorFold#46](https://github.com/gilby/TensorFold/pull/46)
- 統合運用ブランチ（ANE + LatentLoop）: [forest1040/TensorFold (`feat/dsv41-ane-latentloop`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-ane-latentloop)
- 投機的 Soft Thinking ＋ 分離 Soft KV キャッシュ実装ブランチ: [forest1040/TensorFold (`feat/dsv41-speculative-soft-thinking`)](https://github.com/forest1040/TensorFold/tree/feat/dsv41-speculative-soft-thinking)
- 解説書（第 13 章・検算スクリプト `examples/ane_and_soft_thinking.py`）: [forest1040/local-llm-inference-lab](https://github.com/forest1040/local-llm-inference-lab)

---

<small>前の記事: [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/) / 推論アルゴリズム編: [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/) / 常用化・全区間速度まとめ: [DeepSeek-V4.1 の投機的ソフトシンクを常用化する](/essays/deepseek-v41-speculative-soft-thinking-daily-use/)。</small>
