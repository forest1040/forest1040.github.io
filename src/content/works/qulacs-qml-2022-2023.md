---
title: "Qulacs と量子機械学習: 2022–2023 の記録"
description: >
  量子コンピューター Advent Calendar に書いた 3 本の Qiita 記事のまとめ。Qulacs の新機能、scikit-qulacs、パラメータシフト法と誤差逆伝播法、量子 Fisher 行列、MNISQ データセット。そしてその後。
type: "note"
published: 2022-12-05
updated: 2026-12-06
status: "archived"
featured: false
tags:
  - quantum
  - qulacs
  - quantum-machine-learning
  - qiita
language: "ja"
url: "https://qiita.com/forest1040"
---

2022 年 5 月に大阪大学 QIQB に参加してから、量子コンピューター Advent Calendar に 3 本の記事を書きました。
量子回路シミュレータ [Qulacs](https://github.com/qulacs/qulacs) と、その上の量子機械学習について、中の人として書いた記録です。
本文は Qiita にあり、ここでは要約と、その後どうなったかをまとめます。

## 1. Qulacs新機能の紹介（2022-12-05）

**[Qiita で読む →](https://qiita.com/forest1040/items/5736662de999b5e2e844)**

研究用の新機能を追加していた Qulacs-Osaka を本家に統合した [v0.5.0](https://github.com/qulacs/qulacs/releases/tag/v0.5.0) 以降の主な機能の紹介です。

- **NoiseSimulator / CausalConeSimulator**: ノイズのある環境での実行と、測定する量子ビットに関係するゲートだけを計算する光円錐シミュレータ
- **backprop**: 量子機械学習の勾配計算を速くする誤差逆伝播法
- **KAK 分解**: 任意の 2 量子ビットゲートを回転ゲートと CNOT に分解
- **RotX / RotInvX**: 教科書や Qiskit と向きが逆だった回転ゲートへの対処
- **NoisyEvolution**、**逆回路**（`get_inverse()`）、**QASM との相互変換**、**ARM SVE 対応**

## 2. 量子機械学習ライブラリ(scikit-qulacs)の紹介（2022-12-19）

**[Qiita で読む →](https://qiita.com/forest1040/items/5ad07b972650948a20f9)**

Qulacs をバックエンドにした量子機械学習ライブラリ [scikit-qulacs](https://github.com/Qulacs-Osaka/scikit-qulacs) の紹介と、その中身です。

- データを回路に埋め込み、変分回路 U(θ) のパラメータを調整して学習する流れ
- **パラメータシフト法**: 大阪大学発の [Quantum Circuit Learning](https://arxiv.org/abs/1803.00745) で提案された勾配計算と、Qulacs の C++ 実装
- **誤差逆伝播法**: パラメータシフト法は「2 × パラメータ数 × 順伝播」の計算が必要。シミュレータならニューラルネットと同じ逆伝播で、順伝播 1 回分程度にできる

## 3. 誤差逆伝播法と量子Fisher行列とデータセットについて（2023-12-15）

**[Qiita で読む →](https://qiita.com/forest1040/items/03094c356ca868fa4be3)**

- **誤差逆伝播法**の Python 実装をあらためて整理
- **量子 Fisher 行列**: 自然勾配に使う、量子回路モデルの形を表す行列。Tyson Jones の [Efficient classical calculation of the Quantum Natural Gradient](https://arxiv.org/abs/2011.02991) を Qulacs で実装（回転角の向きに注意）
- **MNISQ**: MNIST の画像を [AQCE](https://arxiv.org/abs/2112.14524) で量子回路（OpenQASM）にした、量子機械学習用のデータセット。[PennyLane のデータセット](https://pennylane.ai/datasets/other/mnisq)にも収録された

## その後

- **Qulacs → Scaluq**: 2023 年の記事で「今、新しい量子回路シミュレータを開発中」と書いていたのが、Kokkos ベースの後継 [Scaluq](https://github.com/qulacs/scaluq) です。GPU や Apple Silicon への展開は [Scaluq on Apple GPU](/works/scaluq-apple-gpu/) に。
- **scikit-qulacs → scikit-quri**: 実機での実行を主な対象にした [scikit-quri](https://github.com/Qulacs-Osaka/scikit-quri) に引き継がれています。使い方はハンズオンのスライド [量子回路シミュレータと量子機械学習ライブラリによるプログラミング入門](/works/quantum-programming-qml-slides/) で。
- **MNISQ → 論文**: [MNISQ: A Large-Scale Quantum Circuit Dataset for Machine Learning on/for Quantum Computers in the NISQ era](https://doi.org/10.48550/arXiv.2306.16627)（[Research](/about/research/#papers)）。
- 2023 年の記事で「最近少しずつ実機の制御系にも手を出しつつある」と書いた先が、[OQTOPUS](/works/oqtopus/) と国産量子コンピュータの運用です。

2023 年の記事の最後に書いた一文は、今もそのまま思っています。

> ミクロの世界に織込まれた広大な高次元空間（ヒルベルト空間）で計算して、マクロな世界に結果を取り出せる（測定）というアナログコンピュータのパワーとデジタルの良いところを併せ持つ事ができる（少なくとも理論上は！）
