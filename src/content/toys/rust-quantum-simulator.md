---
title: "量子コンピュータのシミュレータを Rust で作る（2022）"
description: >
  量子コンピュータも Rust も「なんもわからん」状態から、Qulacs の簡易版を Rust に移植した。状態ベクトルからインデックスを取り出すマスクの話。
type: "toy"
published: 2022-04-25
updated: 2022-04-26
status: "archived"
featured: false
tags:
  - quantum
  - rust
  - simulator
  - zenn
language: "ja"
github: "https://github.com/forest1040/qustV2"
url: "https://zenn.dev/forest1040/articles/7b07ce54855409"
---

量子コンピュータの仕事を始める直前、2022 年 4 月に書いた記事です（Zenn、2 部作）。
量子コンピュータも Rust も「なんもわからん」状態から、エンジニアの言う「完全に理解した」状態を目指して、量子回路シミュレータを自作しました。

- **[Part 1: 1 量子ビットゲート →](https://zenn.dev/forest1040/articles/7b07ce54855409)**
- **[Part 2: CNOT など 2 量子ビットゲート →](https://zenn.dev/forest1040/articles/67a7f49701847e)**
- コード: [forest1040/qustV2](https://github.com/forest1040/qustV2)

[Qulacs](https://github.com/qulacs/qulacs) の簡易版を Rust に移植して、Qulacs のチュートリアルが動く程度を目指しています。
一番苦戦したのは、状態ベクトルからゲートを掛ける要素のインデックスを取り出すところでした。
`(index & mask_low) + ((index & mask_high) << qubits.len())` で 0 基底側のインデックスを作り、マスクの幅だけずらして 1 基底側を取る。この 1 行が分かるまでが長い。

その翌月に QIQB に参加して、本物の Qulacs の中の人をやることになりました。
その後の話は [Qulacs と量子機械学習: 2022–2023 の記録](/works/qulacs-qml-2022-2023/)と [Scaluq on Apple GPU](/works/scaluq-apple-gpu/) に。
