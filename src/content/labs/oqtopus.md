---
title: "OQTOPUS"
description: >
  Open Quantum Toolchain for OPerators & USers。量子コンピュータをクラウドで動かすためのオープンソースのソフトウェアスタック。
type: "lab"
published: 2025-03-24
status: "stable"
featured: 1
tags:
  - quantum
  - cloud
  - oss
  - systems
language: "ja"
author: "OQTOPUS Team (Toshio Mori, member)"
github: "https://github.com/oqtopus-team"
url: "https://oqtopus-team.github.io/"
---

**OQTOPUS**（Open Quantum Toolchain for OPerators & USers）は、大阪大学 量子情報・量子生命研究センター（QIQB）を中心に開発している、
量子コンピュータ・クラウドサービス向けの基本ソフトウェア群です。2025 年 3 月にオープンソースとして公開し、運用を始めました。
森俊夫 / forest1040 は開発チームの一員です。

量子コンピュータを「実験室の装置」から「コンピュータシステム」にするための部品をそろえています。

名前の由来の一つは、大阪大学のスーパーコンピュータ **OCTOPUS** へのリスペクトです。C を Q に替えて OQTOPUS。
2026 年 12 月には、その OCTOPUS と QIQB の超伝導量子コンピュータを OQTOPUS でつないだ量子・HPC 連携基盤
[SEAFOOD](https://www.d3c.osaka-u.ac.jp/2026/11/public-20281109/) が運用を始めました。タコの次は海鮮です。
QNOTQ のロゴのタコとのつながりは [The Cycle](/about/the-cycle/#octopus) に書いています。

- 量子プログラムの変換・最適化ソフトウェアをユーザーが選べる仕組み（ベンダー・ロックインにさようなら）
- 量子計算と古典計算の協調処理（量子古典ハイブリッド実行）
- 量子プログラムの並列実行と、チップの空き量子ビットを使う[量子マルチプログラミング](/works/quantum-multiprogramming/)
- 国産量子コンピュータの運用と、「富岳」などの HPC との連携

## 論文

- N. Kakuko, S. Gokita, N. Masumoto, K. Matsumoto, *et al.*,
  “A Practical Open-Source Software Stack for a Cloud-Based Quantum Computing System,”
  [arXiv:2507.23165](https://arxiv.org/abs/2507.23165) (2025).

## 関連する Works

- [OpenQARP / OQTOPUS Cloud アダプタ](/labs/oqtopus-openqarp/): OpenQARP / Qiskit V2 から OQTOPUS Cloud を使う
- [量子コンピュータとは？（講演スライド）](/works/quantum-computing-intro-slides/): OQTOPUS のシステム構成を一般向けに解説

## 関連ニュース

- [世界最大規模！量子コンピュータ・クラウドサービス向けの基本ソフトウェア群をオープンソースとして公開・運用開始](https://resou.osaka-u.ac.jp/ja/research/2025/20250324_1)（大阪大学, 2025-03）
- [ベンダー・ロックインにさようなら！ 量子プログラムの変換・最適化ソフトウェアをユーザーが選択](https://resou.osaka-u.ac.jp/ja/research/2025/20250204_1)（大阪大学, 2025-02）
- [世界初！量子コンピュータの「空きスペース」をフル活用 計算待ち時間を短縮する量子マルチプログラミングを開発](https://resou.osaka-u.ac.jp/ja/research/2026/20260609_1)（大阪大学, 2026-06）
- [Qubitcore、大阪大学QIQB「OQTOPUS」チームと共同研究を開始](https://prtimes.jp/main/html/rd/p/000000012.000166227.html)（PR TIMES, 2026-09）
- [Qubitcoreと阪大、イオントラップ型量子コンピュータのクラウド基盤で共同研究](https://news.dellows.jp/106155/)（Dellows News, 2026-09）
- [オープンソースで研究開発！OQTOPUSを使った量子コンピュータのクラウド化とDevOpsの取り組み](https://www.sbbit.jp/movie/sp/15393)（ビジネス+IT, 2025-06 講演、動画は会員限定）

開発の経緯や裏話は、[研究活動](/about/research/)のページの講演・メディア掲載も参照してください。
