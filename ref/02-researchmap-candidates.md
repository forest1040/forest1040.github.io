# researchmap から抽出した QNOTQ Lab コンテンツ候補

**Source:** https://researchmap.jp/forest1040 (取得元: researchmap API, 2026-12-06 時点)
**目的:** QNOTQ Lab に載せる対象の棚卸し。01.md の方針（業績一覧に限定しない／自分が作ったものを中心に／QNOTQ Lab は著者名にしない）に沿って分類する。

researchmap の内訳: 論文 11 / MISC（報道・プレス）22 / 書籍等 3 / 講演 28 / Works（ソフトウェア）5 / 受賞 3 / 研究課題 1

---

## A. Works にすぐ追加できるもの（単著・自作）

| type | タイトル | 公開 | リンク | メモ |
| --- | --- | --- | --- | --- |
| book | ゼロから作る FTQCシミュレータ（基礎編） | 2026-10 | https://forest1040.github.io/ftqc-book/ | 日本語 278 p。表面符号から格子手術、d=3 統合実行まで。Stim + Python |
| guide | Google Verifiable QCC 技術ガイド（KickMix の 3 課題を理解する） | 2026-11 | https://forest1040.github.io/google-verifiable-qcc-guide/ | 日本語 112 p。invsqrt・dqi・dfthcsos。2026-12-05 改訂 |

→ 既存の FTQC Vendor Guide と並べると「FTQC 三部作」として見せられる。

## B. Works に「参加・共著」として載せる候補

01.md 36 節「著者・制作者は個人」に合わせ、役割（開発メンバー、分担執筆など）を明記する。

| type | タイトル | リンク | 役割の書き方案 |
| --- | --- | --- | --- |
| lab | OQTOPUS（量子コンピュータ・クラウド向け OSS ソフトウェアスタック） | https://github.com/oqtopus-team | 開発メンバー。論文 arXiv:2507.23165 と組で紹介 |
| lab | Qulacs（量子回路シミュレータ） | https://github.com/qulacs/qulacs | コントリビュータ |
| lab | Scaluq（Qulacs 後継の高速量子回路シミュレータ） | https://github.com/qulacs/scaluq | コントリビュータ |
| lab | scikit-qulacs | https://github.com/Qulacs-Osaka/scikit-qulacs | 量子機械学習ライブラリ |
| lab | scikit-quri | https://github.com/Qulacs-Osaka/scikit-quri | 量子機械学習ライブラリ |
| book | 量子イノベーションハンドブック（エヌ・ティー・エス, 2026-04） | http://ci.nii.ac.jp/ncid/BD18236523 | 分担執筆: 第7章「量子コンピュータのためのオープンソースライブラリ」 |

→ 案: 6 本とも Works に個別エントリを作るより、OQTOPUS だけ個別エントリにし、残りは About の「Software」節に一覧でまとめるのが「業績一覧に限定しない」方針に合う。

## C. About に載せる（新設 `/about/research/` も可）

### プロフィール
- 所属: 大阪大学 量子情報・量子生命研究センター（QIQB）
- 研究キーワード: 量子コンピュータ、自然言語処理
- 研究分野: ソフトウェア、計算機システム
- 研究課題: NISQ 時代を見据えたバッチ型量子回路シミュレータの開発（2024-04〜）

### 受賞
- 2026-02 Continental Quantum City Prize Asia: Osaka, Japan "Osaka Quantum Discovery"（QIQB）
- 2024-03 第53回 日本産業技術大賞 内閣総理大臣賞（日刊工業新聞社）
- 2023-11 大阪大学賞（国産量子コンピュータ開発チーム）

### Selected Papers（11 本から選抜案）
- A Practical Open-Source Software Stack for a Cloud-Based Quantum Computing System (arXiv:2507.23165, 2025)
- Quantum circuit unoptimization — *Physical Review Research* 7, 023139 (2025)
- Current numbers of qubits and their uses — *Nature Reviews Physics* (2024)
- Integrating Classical and Quantum Software for Enhanced Simulation of Realistic Chemical Systems (arXiv:2506.18877, 2025)
- Prototype of a Batched Quantum Circuit Simulator for the Vector Engine — SC'23 Workshops (2023)
- MNISQ: A Large-Scale Quantum Circuit Dataset for Machine Learning on/for Quantum Computers in the NISQ era (arXiv:2306.16627, 2023)
- その他: AFQMC with QSCI (2025)、Atomistic foundation models (2024)、CV photonic compensators (OECC 2023)

### Selected Talks（28 件から選抜案）
- 2026-08 Kokkos による性能可搬性を備えたバッチ量子回路シミュレータの開発と評価（SWoPP2026）
- 2026-08 ABCI-Q における量子・HPC ハイブリッド計算基盤の実装事例（SWoPP2026）
- 2026-05 量子コンピュータを「実験室の装置」から「コンピュータシステム」へ（CodeZine）
- 2025-08 量子マルチプログラミングによる量子計算機スループットの最適化（SWoPP2025）
- 2025-03 1万量子ビットの実現に向けた量子コンピュータシステム化の課題（HPC・QS 合同研究会）
- 2024-09 大阪大学がフルスタックで研究開発！量子コンピュータのクラウド化を支える DevOps の取り組み（Developers Summit 2024 KANSAI）
- 2024-08 国産量子コンピュータの運用とその課題について（SWoPP2024）
- 2023-07 量子コンピュータ開発について（Kernel/VM 探検隊@東京 No16）
- アウトリーチ: 量子サイエンスキャラバン2026、万博「エンタングル・モーメント」量子プログラミング体験、高校での出張講義 など

### In the Media（22 件から選抜案）
- 2026-11 大阪大学 量子・HPC 連携基盤 SEAFOOD を運用開始
- 2026-06 量子マルチプログラミング（世界初、Forbes JAPAN でも紹介）
- 2026-04 量子、ソフトが立役者に 国産機の開発支えた阪大 QIQB（日経）
- 2026-03 量子コンピュータ「叡-Ⅱ」の運用開始（理研）
- 2026-01 むちゃぶり量子クラウド開発、要件定義なし・人材不足 突破口開いた合宿（日経クロステック／日経エレクトロニクス）
- 2025-07 「純国産」量子コンピュータ稼働、万博会場からクラウド接続
- 2025-03 量子コンピュータ・クラウド向け基本ソフトウェア群を OSS 公開（OQTOPUS）
- 2024-05 「富岳」と「叡」の連携利用を実証

## D. Essays / Toys の種（researchmap から派生）

業績そのものではなく、そこから書ける読み物・遊び。

| 区分 | 種 | 元ネタ |
| --- | --- | --- |
| essay | 要件定義なし・人材不足の量子クラウド開発を合宿で突破した話（当事者版） | 日経クロステック 2026-01 / 日経エレクトロニクス 2026-06 |
| essay | 量子コンピュータを「実験室の装置」から「コンピュータシステム」へ | CodeZine 2026-05 |
| essay | 量子コンピュータの「空きスペース」：量子マルチプログラミングを一般向けに | 阪大プレス 2026-06 |
| essay | 量子回路をわざと最適化しない（Quantum circuit unoptimization の軽い紹介） | PRR 2025 |
| essay | 美術館に量子コンピュータを置いた話 | 東京都現代美術館 2026-01/02、万博 2025-08 |
| toy | 量子回路アンオプティマイザ（回路を壊さず冗長にするデモ） | Quantum circuit unoptimization |
| toy | 量子マルチプログラミングのパズル（チップの空き量子ビットに回路を詰め込む） | SWoPP2025 / 2026-06 プレス |

## 載せないもの

- e-Rad ID 等の識別子（ORCID と researchmap へのリンクのみで十分）
- MISC のうちイベント告知だけのもの（必要なら Talks にまとめる）

---

## 推奨する次の一手

1. A の 2 冊を Works に追加（すぐできる）
2. B のうち OQTOPUS を Works に追加
3. About に Research（受賞・Selected Papers・Talks・Media・Software）を追加し、researchmap へリンク
4. D から Essay を 1〜2 本書く
