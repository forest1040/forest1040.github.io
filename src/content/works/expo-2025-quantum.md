---
title: "万博で量子コンピュータを動かしてきた話"
description: >
  大阪・関西万博「エンタングル・モーメント」の展示の記録。会場のタブレットから大阪大学の量子コンピュータ実機を動かし、会場と実験室の LED を同時に光らせた。
type: "note"
published: 2025-12-12
status: "stable"
featured: false
tags:
  - quantum
  - outreach
  - expo2025
  - zenn
language: "ja"
url: "https://zenn.dev/forest1040/articles/8098ffe897b50c"
---

2025 年の大阪・関西万博で、本物の量子コンピュータと実験室をリアルタイムでつないだ展示の裏側を、一般向けに書いた記事です（Zenn）。
期間中に実行されたジョブは 20,414 件でした。

**[Zenn で読む →](https://zenn.dev/forest1040/articles/8098ffe897b50c)**

展示の流れは、会場で量子計算を実行し、実験室の装置が光って動き、その様子をライブ配信する、というものです。

- 会場のタブレット（Qulacs GUI）で量子回路を作って実行すると、クラウド経由で大阪大学の量子コンピュータ実機に命令が送られる
- ジョブが走ると会場の LED が光り、同時に夢洲から遠く離れた実験室の冷凍機の LED も光る
- 苦労した点: LED 制御には排他ロックが必要（同時命令でラズパイがハングする）、配線の向きを間違えると LED が壊れる（付箋だらけになった）、会場ネットワークは不安定で最後はモバイル Wi-Fi、RDP を切ると配信が止まる
- 来場者からは「量子が光った！」「本当に研究所の装置が動いてるの？」という声があった

関連: [エンタングル・モーメント](https://qiqb.osaka-u.ac.jp/entangle-moment)（QIQB）、講演スライド [量子コンピュータとは？](/works/quantum-computing-intro-slides/)（ゲーミング量子コンピュータ）、[OQTOPUS](/labs/oqtopus/)。
次の展示は東京都現代美術館の[ミッション∞インフィニティ｜宇宙＋量子＋芸術](https://www.mot-art-museum.jp/exhibitions/mission-infinity/)でした。
