---
title: "Scaluq on Apple GPU: Kokkos + AdaptiveCpp + Metal 調査"
description: >
  量子回路シミュレータ Scaluq を、Kokkos の SYCL バックエンドと AdaptiveCpp の Metal バックエンド経由で Apple Silicon の GPU に載せる調査レポート。
type: "note"
published: 2026-11-07
updated: 2026-12-02
status: "experimental"
featured: false
tags:
  - quantum
  - simulator
  - hpc
  - metal
  - apple-silicon
language: "ja"
github: "https://github.com/qulacs/scaluq/pull/463"
---

[Scaluq](https://github.com/qulacs/scaluq) は Kokkos で書かれた量子回路シミュレータで、CUDA、HIP、SYCL などのバックエンドで動きます。
では Apple Silicon の GPU（Metal）では動くのか。
Kokkos の SYCL バックエンドを [AdaptiveCpp](https://github.com/AdaptiveCpp/AdaptiveCpp)（`acpp`）でビルドし、その Metal バックエンドで実行するという経路を試しました（f32 のみ）。

- 調査レポート: [qulacs/scaluq#463](https://github.com/qulacs/scaluq/pull/463)（ドキュメントのみ、日本語）
- 実験的なビルド対応: [qulacs/scaluq#464](https://github.com/qulacs/scaluq/pull/464)（draft）

## わかったこと

環境は M3 Ultra、macOS 26.7.1、AdaptiveCpp develop、Kokkos 5.2.0 です。

- **素の SYCL なら AdaptiveCpp の Metal バックエンドはちゃんと動く。** `parallel_for`、`sycl::reduction`、ローカルメモリとバリア、group / sub-group アルゴリズムは GPU 上で正しく動く。64 bit atomics も正しいが、競合するととても遅い。
- **Kokkos 5.2.0 の SYCL バックエンドは、そのままでは `acpp` でビルドできない。** DPC++ 専用のフラグや oneAPI 拡張、AdaptiveCpp が実装していない `kernel_bundle`、そして単一パス SSCP コンパイラでは `__SYCL_DEVICE_ONLY__` が定義されないことが壁になる。
- **ローカルパッチ（Kokkos 約 120 行）を当てると Kokkos は Metal で動くが、一部だけ。** `parallel_for` や `Kokkos::Random` は動く。一方 `parallel_reduce` と `parallel_scan` は、ワークグループが複数になると結果が狂う。
- その原因は素の SYCL でも再現した。最後のワークグループから部分結果が見えない、AdaptiveCpp の Metal でのメモリ順序のバグらしい。上流（AdaptiveCpp、Kokkos）にも報告済み。

## その後

Apple GPU には `double` がないため、デバイス上の乱数生成を float とカウンタベース（Philox4x32-10）に置き換えました。
2^24 振幅で GPU が固まって再起動が必要だった Haar ランダム状態の生成が、2^28 振幅でも 67 ms で終わるようになっています。

性能値は、計測中に別ジョブが GPU を使っていたため暫定扱いです。静かな GPU で測り直すのが次の宿題です。

## 関連: Scaluq 本体への貢献

この調査と並行して、Scaluq 本体にも機能追加と高速化の PR を出しています（2026 年 11〜12 月にマージ 9 件）。
1 量子ビット Pauli 回転の専用カーネル、バッチ状態ベクトルへの Pauli 演算子適用と重み付き線形演算、NumPy との転送などです。
一覧は [Research](/about/research/#software) にあります。
