---
title: "コンピュータに解けない問題はあるのか？ ― 動かして学ぶ P・NP・量子計算"
description: >
  トランプ 8 枚の並べ替え実験から、P・NP・還元・NP 完全・Grover・BQP、そして「理論上速い ≠ 現実に速い」の損益分岐点まで。高校数学程度・プログラミング未経験から読める、Python 実験つきの入門書。
type: "book"
published: 2026-12-07
status: "beta"
featured: false
tags:
  - complexity
  - quantum
  - python
  - introduction
language: "ja"
github: "https://github.com/forest1040/intro-computational-complexity"
url: "https://forest1040.github.io/intro-computational-complexity/"
pdf: "https://forest1040.github.io/intro-computational-complexity/intro-complexity.pdf"
---

「答え合わせが簡単なら、解くのも簡単なのか？」「量子コンピュータなら難しいパズルも一瞬で解けるのか？」
この二つの問いを、トランプ 8 枚の実験と数値表・グラフを手がかりに、一本道でたどる入門書です。
前提は高校数学まで。線形代数や量子力学の予備知識も、プログラミング経験も要りません。
本文は全 111 ページ（前付 6 ページ＋本文・付録 105 ページ）です。

## 書いた経緯

最近、「P = BQP とは？」と聞かれたので、解説資料を作ってみました。

計算量クラスは抽象的で、アルゴリズムを考えるにはとても大事です。
ただ、実際のシステムで扱うときは適用範囲に気をつけないといけない、と思ってしまい、これまでいまひとつ本気になれませんでした。
今回は最近の流行りに乗ってみました。本書の最終章が「理論上速い ≠ 現実に速い」なのは、そのためです。

まずは入門編です。
完全版は、Python・Haskell・Lean をそれぞれの得意な領域で動かしながら理解する構成になっています（準備中）。

**Run → Measure → Name & Define → Apply.**

まず身近な例を動かして数字の違いを確かめ、名前と記号はあとから添える、という順で書いています。
各章は本文（約 6 割）と「★ もう少し正確に知りたい人へ」の発展節（約 4 割）の二層構造で、本文だけでも読み切れます。

## 3 部構成

| 章 | 部 | 内容 |
| --- | --- | --- |
| 1–4 | I まずは動かして測ってみよう | トランプ並べ替えの実測と逆転、倍増実験と Big-O、0-1 ナップサックの指数爆発、辞書前処理の損益分岐点 |
| 5–9 | II 「解く」と「確かめる」 | P、地図 3 色塗りと NP、多項式時間還元、Cook–Levin と NP 完全、P = NP 問題の意味 |
| 10–12 | III 量子計算と実用性 | 波の干渉と Grover 探索、Shor と BQP vs NP、東京→大阪の総時間で見る「理論上速い ≠ 現実に速い」 |

付録は、高校数学のミニ復習、Python 実験の再現手順、完全版の「地図」（空間・乱択・並列・Lean 4 形式検証）への道案内の 3 編です。

## Python で再現する

本書の 13 枚の図と実測表は、すべて同梱の Python 実験スクリプトで生成しています。

```bash
git clone https://github.com/forest1040/intro-computational-complexity.git
cd intro-computational-complexity/python
uv sync --locked
uv run --locked python -m unittest discover -s tests -v
```

Python 実験・テストコードは MIT License です。書籍 PDF の著作権は著者に留保しています（個人学習や授業での無償閲覧は自由です）。
誤植や再現の不具合は [GitHub Issues](https://github.com/forest1040/intro-computational-complexity/issues) へお知らせください。
