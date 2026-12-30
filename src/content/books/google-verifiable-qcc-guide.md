---
title: "Google Verifiable QCC 技術ガイド"
description: >
  KickMix の 3 課題 invsqrt・dqi・dfthcsos の数学的背景、回路最適化、費用と検証を解説する全 127 ページの日本語技術ガイド。
type: ["book", "guide"]
published: 2026-11-08
updated: 2026-12-30T16:36:00+09:00
status: "beta"
featured: 3
tags:
  - quantum
  - compiler
  - circuit-optimization
  - mathematics
language: "ja"
github: "https://github.com/forest1040/google-verifiable-qcc-guide"
url: "https://forest1040.github.io/google-verifiable-qcc-guide/"
pdf: "https://forest1040.github.io/google-verifiable-qcc-guide/Google_Verifiable_QCC_Technical_Guide.pdf"
---

Google の Verifiable Quantum Circuit Compilation（KickMix）で公開された 3 つの課題、invsqrt、dqi、dfthcsos を題材にした日本語の技術ガイドです。数学の基礎、公開回路の構造、費用と検証の読み方を説明します。

- 日本語 / 全 127 ページ / PDF 約 1.38 MiB / 2026 年 12 月 30 日改訂
- 公開回路の取得日: 2026 年 10 月 30 日・11 月 4 日・11 月 13 日・12 月 5 日・12 月 12 日・12 月 19 日・12 月 26 日・12 月 30 日
- [PDF](https://forest1040.github.io/google-verifiable-qcc-guide/Google_Verifiable_QCC_Technical_Guide.pdf) ・ [ガイドのページ](https://forest1040.github.io/google-verifiable-qcc-guide/) ・ [GitHub](https://github.com/forest1040/google-verifiable-qcc-guide)

公開回路は取得日ごとに更新されるため、ガイドも改訂しています。
Zenn の紹介記事: [Googleの量子回路最適化Kaggleコンペを理解するための日本語技術ガイドを公開しました](https://zenn.dev/forest1040/articles/4c00c70116953e)

## 2026 年 12 月 30 日改訂の主な内容

12 月 19 日・26 日・30 日の調査を追加し、3 課題の公開回路の設計変更と検証結果を追補しました。12 月 30 日取得版では dfthcsos を公式 Verifier で再実行し、invsqrt と DQI は同一ハッシュの公開レシートを照合しています。

- invsqrt の桁上がりと測定位相: 到達する状態で既存のパリティを使って桁上がりの計算を短縮する例と、値と位相を両方調べる局所検査を追加しました。
- DQI の積再利用と検証条件: 消去直前の値を再利用する書換えと、共通の入力・マスクで復号器を比較する際の測定条件を整理しました。
- dfthcsos のローダーと係数: 補正マスクの重なりを図で説明しました。ローダー 1 パスの削減は C22 から C27 で 7 CCX、12 月 26 日版からの累計で 29 CCX です。
- 公開スコアと検証記録: 配布者の Public スコア 34.02963 と既定 salt での計算値 34.02966 を区別し、付録 G に公開版 V49 の 18 ファイルの SHA-256 と照合結果を収録しました。取得時の首位 38.45076 に対応する回路は未特定です。

## 構成

| 章 | 内容 | 本文ページ |
| --- | --- | --- |
| 第 1 章 | KickMix と Verifier（命令・シミュレーション・検証の範囲） | p. 1 |
| 第 2 章 | 回路最適化の数学（Carleman 線形化・Walsh 展開・Horner 法・ANF） | p. 8 |
| 第 3 章 | KickMix 回路の最適化手法（費用モデル・Toffoli・位相回転・量子ビット数） | p. 36 |
| 第 4 章 | invsqrt（桁上がりの簡約・測定位相） | p. 53 |
| 第 5 章 | dqi（Reed–Solomon 復号・積の再利用・検証条件） | p. 62 |
| 第 6 章 | dfthcsos（ANGLE 回路・角度語・ローダー合成） | p. 74 |
| 第 7 章 | 公開回路の評価と検証方法（再現条件・近似誤差・結果の信頼性） | p. 96 |
| 第 8 章 | 3 課題の比較と今後の最適化課題（公開組合せの推移・順位表との区別・研究課題） | p. 101 |
| 付録 F | 改訂履歴（今回の追補と前版の位置付け） | p. 113 |
| 付録 G | 公開版 V49 の検証記録（18 ファイルの SHA-256・検証条件） | p. 115 |

最新の PDF と改訂内容は[ガイドのページ](https://forest1040.github.io/google-verifiable-qcc-guide/)を参照してください。
