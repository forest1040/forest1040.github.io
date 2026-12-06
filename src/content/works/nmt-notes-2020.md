---
title: "ニューラル機械翻訳の実践と理論（2020）"
description: >
  量子の前、AI エンジニアだった頃の学習ノート。OpenNMT の実行から、RNN・Seq2Seq・Attention・Transformer、OpenNMT-py のソースコードリーディングまで、約 40 ページ。
type: "note"
published: 2020-07-26
updated: 2020-08-15
status: "archived"
featured: false
tags:
  - nlp
  - machine-translation
  - transformer
  - deep-learning
language: "ja"
url: "https://forest1040.growi.cloud/5f1ce8415b4fb90049c1abcf"
---

2022 年に量子コンピュータの仕事を始める前、フリーランスの AI エンジニアだった頃に GROWI に書きためた、ニューラル機械翻訳（NMT）の学習ノートです。
更新は 2020 年夏で止まっていますが、Not Only Quantum の「Only ではない」側の原点として置いておきます。

**[GROWI で目次を開く →](https://forest1040.growi.cloud/5f1ce8415b4fb90049c1abcf)**

## 目次

- **OpenNMT のサンプル実行**: ニューラル機械翻訳の実践と理論（その 1、番外編、その 2）
- **ニューラルネットワーク**: ニューラルネットワークの学習（その 1、その 2）
- **ゼロから作る Deep Learning 2（自然言語処理編）**: その 1〜3（seq2seq まで）
- **ニューラルネットワークを使った自然言語処理**: RNN (LSTM)、Seq2Seq、Attention、Transformer
- **自然言語処理**: 前処理でよく使う技術
- **OpenNMT-py ソースコードリーディング**: 準備、PyTorch と torchtext、前処理、学習、推論（Beam Search / Greedy Search、Encoder / Decoder、MultiHeadedAttention、LayerNorm など）
- **OpenNMT-py-Simple (onps) の作成**: 工事中のまま

同じ頃 Zenn に書いた [Transformerで翻訳AIを作成しようぜ](https://zenn.dev/forest1040/articles/4f81762ca58ba810129b)（2020-09）では、
Google Colaboratory の GPU で、京都フリー翻訳タスク（KFTT）のコーパスを使って日英翻訳モデルを学習しています。

## その後

ここで読んでいた Transformer は、6 年後に手元の Mac で巨大な MoE モデルとして動かすことになりました。
推論の理論と実装は [Local LLM Inference Lab](/books/local-llm-inference-lab/)、Metal カーネルの改造は [ds4 Metal hacks](/works/ds4-metal/) にあります。
