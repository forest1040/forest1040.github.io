---
title: "量子回路シミュレータと量子機械学習ライブラリによるプログラミング入門"
description: >
  ハンズオン講演のスライド。量子状態とゲートを手で計算し、Qulacs のブラウザ版シミュレータで答え合わせをして、scikit-quri で量子機械学習を動かす。
type: "slides"
published: 2026-04-17
status: "stable"
featured: false
tags:
  - quantum
  - qulacs
  - quantum-machine-learning
  - hands-on
language: "ja"
pdf: "/files/slides/quantum_program_qml.pdf"
---

量子コンピュータに「手を動かして」慣れるためのハンズオン講演のスライドです（全 49 枚）。
同じ題目でオープンソースカンファレンス 2025 Osaka でも講演しています。

**[スライド（PDF, 約 3 MB）を開く](/files/slides/quantum_program_qml.pdf)**

> 量子回路シミュレータを動かしながら、量子コンピュータに慣れてみましょう。
> ついでに手で計算しながら、量子コンピュータの気持ちになってくれると嬉しいです。

## 内容

1. **量子コンピュータとは**: 量子ビットと重ね合わせ、量子もつれ、ブロッホ球、状態ベクトルのメモリ量（48 量子ビットで「富岳」並み）
2. **量子プログラミング**: 量子回路と量子ゲート、なぜユニタリ行列なのか。結局やっているのは行列の掛け算
3. **ハンズオン（量子プログラミング）**: [Qulacs Simulator](https://qulacs-gui.github.io/qulacs-simulator/) で X、H、サンプリング、オブザーバブルと期待値、位相、Bell 状態、半加算器。どれも手計算で答え合わせ
4. **量子機械学習**: 量子特徴量、量子回路学習、量子カーネル法
5. **ハンズオン（量子機械学習）**: [scikit-quri](https://github.com/Qulacs-Osaka/scikit-quri) のチュートリアル（QNN 回帰、量子 SVM、量子カーネル t-SNE）を Colab で
6. **論文紹介**: Exponential quantum advantage in processing massive classical data（[arXiv:2604.07639](https://arxiv.org/abs/2604.07639)）

X ゲートで |000⟩ が |001⟩ に跳ねるところを手で確かめるあたりは、[The Cycle](/about/the-cycle/) の X gate の話とつながっています。
