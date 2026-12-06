---
title: "ゼロから作る FTQCシミュレータ（基礎編）"
description: >
  表面符号の基礎から回路レベル格子手術、d=3 統合実行まで。Stim と Python で動くシミュレータを組み上げる日本語の教科書。
type: "book"
published: 2026-10-11
updated: 2026-12-05
status: "beta"
featured: true
tags:
  - quantum
  - ftqc
  - qec
  - stim
language: "ja"
github: "https://github.com/forest1040/ftqc-book"
url: "https://forest1040.github.io/ftqc-book/"
pdf: "https://forest1040.github.io/ftqc-book/book/main.pdf"
---

誤り訂正とは何か。1 パッチ 9 個のデータ量子ビットで、どこまで模擬できるのか。
表面符号と格子手術の理論を、Stim と Python による段階的な実装で、動くシミュレータまでつなぐ教科書です。
本文は第 1〜25 章と付録 A〜D、全 278 ページあります。

**Theory → Implementation → Verification.**

## 3 つの Stage

| 章 | Stage | 内容 |
| --- | --- | --- |
| 1–5 | 基礎 | 量子計算と誤り訂正の理論、なぜ FTQC シミュレータが必要か |
| 6–13 | 01 MPP | 表面符号パッチと MPP シンドローム、トランスバーサル操作、格子手術、T ゲートと QPD |
| 14–19 | 02 Circuit Level | アンシラ回路と hook 誤り、回路レベル merge、格子手術 CNOT と T テレポート |
| 20–25 | 03 d=3 Integrated | 命令計画とイベント分解、トラジェクトリ実行、tsim バックエンド、可視化とベンチマーク |

各 Stage は独立した Python 環境（uv）で実行できます。各章は「やること・スコープ外」と合否基準を明示する構成です。

```bash
uv sync --locked
uv run --locked pytest -q tests
uv run --locked python examples/ch25_d3_benchmark.py
```

[FTQC Vendor Guide](/works/ftqc-vendor-guide/) がハードウェアの側から FTQC を眺めるのに対して、こちらは自分で作って確かめる側の本です。
