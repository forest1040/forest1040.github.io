---
title: "ゼロから作る FTQCシミュレータ（基礎編）"
description: >
  表面符号の基礎から回路レベル格子手術、d=3 統合実行まで。Stim と Python で動くシミュレータを組み上げる日本語の教科書。
type: "book"
published: 2026-10-11
updated: 2026-12-05
status: "beta"
featured: 2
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


## 今後の予定（第 26 章以降）

基礎編では、符号距離 d=3 の統合シミュレータを組み上げました。
第 26 章では、誤り訂正後に残る論理誤りを X<sub>L</sub> だけで表すと何を見落とすのか、という問いから始めます。
その後、符号距離の一般化、異なる符号間の演算、資源の見積もり、実機評価へと進みます。

**第 VI 部 Stage 04: 残差モデルの完全化**

26. 残差が X<sub>L</sub> のみである限界
27. シンプレクティック Pauli フレーム
28. フレーム化の一般化

**第 VII 部 Stage 05: 距離一般化・Λ・MSC**

29. 距離一般化と Λ 測定
30. Magic State Cultivation

**第 VIII 部 Stage 06: 発展的トピック（qLDPC・異符号間演算・窓デコード）**

31. 共通基盤の一般化
32. qLDPC と BB メモリ
33. 異符号間 merge と code switching
34. スケジューラと窓デコード
35. Pauli-based computation

**第 IX 部 Stage 07: 更に発展的トピック（ノイズと復号・資源見積もり・実機評価）**

36. バイアスノイズと XZZX
37. Floquet honeycomb
38. ソフト出力・希少事象・フラグ
39. 相関デコードと窓との対比
40. 消失ノイズと DEM キャリブレーション
41. 論理 RB と合成可能性
42. 時空ルーティング
43. 任意角回転と資源ファクトリ
44. 厳密ガジェットと損益分岐
45. Clifford 安定化群による魔法状態の厳密模擬
46. 論理回路切断と量子化学
47. フルスタック最適化と実機評価

**第 X 部 まとめ**

48. まとめと今後

（[本のページ](https://forest1040.github.io/ftqc-book/)の「今後の予定」より。2026-12-05 時点）

## 適用範囲

公開している Stage 03 は、符号距離 d=3、各パッチ 9 個のデータ量子ビットに固定した模擬環境です。
距離の一般化や、完全な X/Y/Z 相関残差の実装は含みません。実ハードウェアの性能を示すものではありません。
コードは MIT、本文と教材図は CC BY 4.0 です。

Zenn の紹介記事: [StimでFTQCシミュレータをゼロから作る本を公開しました（ソースコード付き）](https://zenn.dev/forest1040/articles/588f4d59dd3a68)

[FTQC Vendor Guide](/books/ftqc-vendor-guide/) がハードウェアの側から FTQC を眺めるのに対して、こちらは自分で作って確かめる側の本です。
