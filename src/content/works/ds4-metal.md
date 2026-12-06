---
title: "ds4 Metal hacks: DeepSeek V4.1 と Inkling 2 Small を M3 Ultra で回す"
description: >
  ローカル LLM 推論エンジン ds4 の Metal バックエンドに、DeepSeek V4.1 の recurrent-depth 推論と Inkling 2 Small 対応を足し、M3 Ultra 向けにカーネルを詰めていく実験。
type: "lab"
published: 2026-12-03
updated: 2026-12-05
status: "experimental"
featured: false
tags:
  - llm
  - inference
  - metal
  - apple-silicon
language: "ja"
github: "https://github.com/forest1040/ds4"
---

[ds4](https://github.com/antirez/ds4) は、DeepSeek 4 Flash / PRO を Metal、CUDA、ROCm で動かすローカル推論エンジンです。
そのフォークで、Mac Studio（M3 Ultra, 512 GiB）の上で巨大 MoE を少しでも速く、少しでも多く動かすための改造を続けています。
理論側の解説は [Local LLM Inference Lab](/books/local-llm-inference-lab/) にあり、こちらはその実装と計測の現場です。

## upstream へ出している PR

いずれもレビュー待ち（2026-12-06 時点）。

| PR | 内容 |
| --- | --- |
| [#1381](https://github.com/antirez/ds4/pull/1381) | Inkling 2 Small の GGUF 推論を Metal に追加（Unsloth `UD-Q4_K_XL` の 9 シャードを直接ロード、NVFP4 / Q5_K / Q6_K experts） |
| [#1382](https://github.com/antirez/ds4/pull/1382) | DeepSeek V4.1 の recurrent-depth 推論（opt-in）。公開 R5-A@250 アダプタを使い、24〜35 層を 2 回通す |
| [#1383](https://github.com/antirez/ds4/pull/1383) | DeepSeek V4.1 の Metal 候補マスクをパック |
| [#1384](https://github.com/antirez/ds4/pull/1384) | prefill で選択 KV を 16 ヘッドで共有（M3 Ultra） |
| [#1385](https://github.com/antirez/ds4/pull/1385) | IQ2 prefill のタイルを調整（M3 Ultra） |
| [#1387](https://github.com/antirez/ds4/pull/1387) | indexer のキーを 16 クエリで再利用（M3 Ultra） |
| [#1388](https://github.com/antirez/ds4/pull/1388) | causal top-512 のブロックソートを枝刈り（M3 Ultra） |

## 数字の例

DeepSeek-V4.1-Flash（IQ2_XXS / Q2_K）、M3 Ultra 512 GiB での計測です（各 PR の本文より）。

- 選択 KV の 16 ヘッド共有（#1384）: 32 Ki コンテキストで prefill 812 → 832 tok/s（+2.4%）。デコード速度とメモリは変わらない
- indexer キー再利用（#1387）: 256 Ki の prefill で 743 → 754 tok/s（+1.4%）。129,280 トークン分のロジットはビット単位で一致
- recurrent-depth（#1382）: GPU コマンド時間は 27.17 → 47.46 ms/token。層を 2 回通すぶんの代償を、どこで払っているかをトレースで分解している

1〜3% ずつの改善を、結果がビット単位で変わらないことを確かめながら積み上げていく作業です。
地味ですが、手元の Mac で巨大な MoE モデルが動いているのを見るのは、なかなか楽しいものです。

## 進行中のブランチ

- Inkling 2 Small: Q8_0 / Q5_K デコード射影の融合、BF16 sink の融合、prefill チャンクの拡大
- head-major の global KV レイアウト（2026-12-05、試作）
- DeepSeek V4.1: LoRA dispatch のペアリング
