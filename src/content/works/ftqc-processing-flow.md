---
title: "FTQC（誤り耐性量子コンピュータ）の処理フロー的なやつ"
description: >
  誤り訂正は「なんとなく完全に理解した」。でも、それで計算はどうやるのか。誤り訂正符号、魔法状態蒸留、T ゲートのテレポーテーションまで、FTQC の実行の流れを図でたどる。
type: "note"
published: 2024-12-22
status: "stable"
featured: false
tags:
  - quantum
  - ftqc
  - qec
  - zenn
language: "ja"
url: "https://zenn.dev/forest1040/articles/1aeb7c80083da0"
---

FTQC について書いた最初の記事です。Zenn に書いたものの紹介です。

**[Zenn で読む →](https://zenn.dev/forest1040/articles/1aeb7c80083da0)**

エラー訂正は「なんとなく完全に理解した」。でも、それで一体どうやって計算するのか、がさっぱりイメージできなかったので、FTQC の有識者に教わった処理の流れを図にしました。

- 誤り訂正符号とパリティチェック（繰り返し符号から）
- 魔法状態蒸留と、T ゲートのゲートテレポーテーション
- T ゲートを実行するときに、どのタイミングで誤り訂正を挟む必要があるか（測定結果に応じて SX を打つかどうかが決まるため）
- T ゲートを複数実行するときの処理フロー
- 参考: [Magic state cultivation](https://arxiv.org/abs/2409.17595)

記事の最後に「出来ることなら FTQC を創ってみたい」と書いていました。
その 2 年後が、[ゼロから作る FTQCシミュレータ](/books/ftqc-book/)と [FTQC Vendor Guide](/books/ftqc-vendor-guide/) です。
