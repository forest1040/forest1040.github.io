# GitHub（直近半年）から抽出した QNOTQ Lab コンテンツ候補

**Source:** https://github.com/forest1040?tab=repositories と公開 PR（2026-06-06〜2026-12-06、取得 2026-12-06）
**対象:** 公開リポジトリのみ。private リポジトリ（ddq、ftqc-sim など）は除外した。

---

## 1. めぼしいもの（推奨順）

### ★ ds4: DeepSeek V4.1 / Inkling 2 Small の Metal 推論最適化（2026-12）
- Fork: https://github.com/forest1040/ds4 （upstream: antirez/ds4）
- upstream への PR 7 件（すべて open）
  - [#1381](https://github.com/antirez/ds4/pull/1381) Add Inkling 2 Small GGUF inference on Metal
  - [#1382](https://github.com/antirez/ds4/pull/1382) Add opt-in DeepSeek V4.1 recurrent-depth inference on Metal
  - [#1383](https://github.com/antirez/ds4/pull/1383) Pack DeepSeek V4.1 Metal candidate masks
  - [#1384](https://github.com/antirez/ds4/pull/1384) Share selected KV across 16 heads in DeepSeek V4.1 prefill on M3 Ultra
  - [#1385](https://github.com/antirez/ds4/pull/1385) Tune DeepSeek V4.1 IQ2 prefill tiles on M3 Ultra
  - [#1387](https://github.com/antirez/ds4/pull/1387) Reuse DeepSeek V4.1 indexer keys across 16 queries on M3 Ultra
  - [#1388](https://github.com/antirez/ds4/pull/1388) Prune DeepSeek V4.1 causal top-512 block sorting on M3 Ultra
- ブランチの例: Inkling 2 Small の Q8_0 / Q5_K デコードの融合、head-major global KV（2026-12-05）、LoRA dispatch のペアリング
- **載せ方:** Local LLM Inference Lab の「実装編」として追記するか、Lab エントリ「ds4 Metal hacks」を新しく作る。Toys にも向く（M3 Ultra で巨大 MoE を回す話）。

### ★ Scaluq への機能追加と高速化（2026-11〜12）
- upstream: https://github.com/qulacs/scaluq
- マージ済み PR 9 件
  - [#467](https://github.com/qulacs/scaluq/pull/467) 1 量子ビット Pauli 回転を専用カーネルで高速化
  - [#461](https://github.com/qulacs/scaluq/pull/461) Pauli の融合累積とメモリ上限付きの演算子適用
  - [#468](https://github.com/qulacs/scaluq/pull/468) バッチ状態ベクトルへの Pauli 演算子適用
  - [#469](https://github.com/qulacs/scaluq/pull/469) バッチ状態ベクトルの重み付き線形演算
  - [#465](https://github.com/qulacs/scaluq/pull/465) 対角演算子のための要素積
  - [#460](https://github.com/qulacs/scaluq/pull/460) NumPy との転送と部分状態ベクトルアクセス
  - [#458](https://github.com/qulacs/scaluq/pull/458) gate_list() が返す Python オブジェクトの寿命を修正
  - [#456](https://github.com/qulacs/scaluq/pull/456) get_inverse() で GateType を保持
  - [#493](https://github.com/qulacs/scaluq/pull/493) IntelLLVM の SYCL F16 で最適化が遅い問題の回避
- 実験系（open）
  - [#463](https://github.com/qulacs/scaluq/pull/463) F2 調査レポート: Kokkos + AdaptiveCpp + Metal on Apple Silicon
  - [#464](https://github.com/qulacs/scaluq/pull/464) AdaptiveCpp で SYCL バックエンドを Apple GPU 向けにビルド（f32）
  - [#462](https://github.com/qulacs/scaluq/pull/462) XOR グループ化 Pauli 演算子
  - [#494](https://github.com/qulacs/scaluq/pull/494) バッチ Pauli 適用で complex atomics を避ける
- **載せ方:** Research の Software 欄の Scaluq に一言添える。Apple GPU（Metal）で Scaluq を動かす F2 調査は、Note か Toy として独立させる価値がある。

### ★ oqtopus-openqarp: OpenQARP / Qiskit V2 → OQTOPUS Cloud アダプタ（2026-10）
- https://github.com/forest1040/oqtopus-openqarp
- OpenQARP / Qiskit の回路を oqtopus-client で OQTOPUS Cloud に送り、測定分布と期待値を返す。Qiskit V2 の `BaseSamplerV2` / `BaseEstimatorV2` に対応し、トランスパイルはサーバ側に任せる。7 つのサンプルを OQTOPUS Cloud 上で検証済み。
- **載せ方:** Lab エントリ（type: lab, status: experimental）にする。OQTOPUS ページの関連リンクにも加える。

### QI2026 Satellite Workshop & Hackathon サイト（2026-09〜12）
- https://github.com/forest1040/QI2026-WSH / https://forest1040.github.io/QI2026-WSH/
- "Quantum Programming with Japanese Quantum Computers"。2026-12-11、WINC Aichi（名古屋）。主催は RIKEN と大阪大学。QCoder ハッカソンと叡のライブデモ。司会台本は日英併記。
- **載せ方:** Research の Talks / Events に追加する。開催後に Essay（ハッカソン運営記）の種になる。

### ゼロから作る FTQCシミュレータ: サイト化と今後の章立て（2026-10〜12）
- https://github.com/forest1040/ftqc-book
- 第 25 章までの PDF を同梱し、ランディングページと GitHub Pages を整備。2026-12-05 に第 26 章以降のロードマップを追加。
- **載せ方:** 既存の Works エントリに「今後の予定」を追記する（反映済みのエントリを更新）。

### Qualtran fork: KickMix ガイド PDF の追加（2026-10）
- https://github.com/forest1040/Qualtran
- Google Verifiable QCC ガイドの元資料の置き場。
- **載せ方:** 単独では載せず、Google Verifiable QCC ガイドの制作メモとして触れる程度にする。

### QIQB 共同研究先企業 合同説明会ページ（2026-07）
- https://github.com/forest1040/jobfair / https://forest1040.github.io/jobfair/
- **載せ方:** 学内向けのイベントページなので、載せない（またはイベント一覧に 1 行）。

### Qulacs v0.6.14 リリース（2026-07）
- https://github.com/qulacs/qulacs （release v0.6.14 を担当）
- **載せ方:** Research の Software 欄の Qulacs に「v0.6.14 リリース担当」と添える。

---

## 2. 推奨する次の一手

1. Works に **oqtopus-openqarp**（lab）を追加する
2. Works か Toys に **ds4 Metal hacks**（DeepSeek V4.1 / Inkling 2 Small on M3 Ultra）を追加し、Local LLM Inference Lab と相互にリンクする
3. Toys か Note に **Scaluq on Apple GPU（F2 調査）** を追加する
4. Research の Software 欄に Scaluq（マージ済み 9 件）と Qulacs（v0.6.14）の貢献を一言ずつ添える
5. QI2026 Workshop を Research に追加し、開催（12-11）後に Essay を書く
