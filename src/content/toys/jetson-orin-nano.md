---
title: "Jetson Orin Nano やるぜ（2024）"
description: >
  3 連休に Jetson クラスタで MPI な CUDA 環境を作ろうとして、セットアップだけで連休が終わった話。恨み言と愚痴。
type: "toy"
published: 2024-09-23
status: "archived"
featured: false
tags:
  - hardware
  - cuda
  - jetson
  - zenn
language: "ja"
url: "https://zenn.dev/forest1040/articles/eb9afb274e88a5"
---

ラズパイクラスタならぬ Jetson クラスタを作って、MPI で CUDA な開発環境を作りたくなった 3 連休の記録です（Zenn）。
結果、2 台のセットアップが終わったところで連休が終わりました。

**[Zenn で読む →](https://zenn.dev/forest1040/articles/eb9afb274e88a5)**

- 2 台のうち 1 台にはなぜか SD カードスロットがなかった
- SDK Manager はホストが Ubuntu 前提で、JetPack のバージョンとホストの Ubuntu のバージョンが連動している
- 最新の JetPack 6 には QSPI ブートローダの更新が必要で、SD カードがない個体はここで詰む

失敗作や試作品も載せる、というのが Toys の方針なので、載せておきます。
