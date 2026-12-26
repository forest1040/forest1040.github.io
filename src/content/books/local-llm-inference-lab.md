---
title: "Local LLM Inference Lab"
description: >
  MiniMax-M4・ds4・TensorFold を題材に、ローカル LLM 推論の理論・実装・性能を説明する日本語の解説書と実験コード。
type: ["lab", "book"]
published: 2026-12-04
updated: 2026-12-26
status: "beta"
featured: false
tags:
  - llm
  - inference
  - moe
language: "ja"
github: "https://github.com/forest1040/local-llm-inference-lab"
pdf: "https://github.com/forest1040/local-llm-inference-lab/blob/main/book/MiniMaxM4_Guide.pdf"
---

Transformer と次トークン予測に触れた読者向けに、MoE の復習から MiniMax-M4 の推論効率と学習方法までを説明する非公式ガイドです。
解説書（PDF）と、手計算をコードで確かめるための実験スクリプトを同じリポジトリで公開しています。

## 構成

- 理論: 小さな行列で Causal Self-Attention を計算し、MoE が選んだ専門家の出力を混合する
- アーキテクチャ: MSA2 の索引と主枝、領域別強化学習と蒸留、比較対象としての再帰的深さ
- 基本実装: 理論編の例を NumPy で確かめ、長文生成の KV cache と NVMe の読み出しを扱う
- 応用: エージェントの完了時間と成功率の測り方、評価表の読み方、[forest1040/ds4](https://github.com/forest1040/ds4) の Metal 実装、TensorFold における GPU と Apple Neural Engine の 40 層並列 Prefill（`ANEBinaryPoint` `Q12.20` 固定小数点累算精度・SoC 省電力収支）および潜在空間 CoT（Soft Thinking + Marlin RMS 整合、投機的 Soft Thinking の決定論的 `exact` ゲート、マルチターン・ツール対話向け分離 KV キャッシュの設計と実測）

## 手計算をコードで確かめる

```sh
uv run book/examples/attention.py
uv run book/examples/msa2_selection.py
uv run book/examples/loop_and_mask.py
uv run book/examples/ds4_memory.py
uv run book/examples/ane_and_soft_thinking.py
```

解説書とコードは CC BY 4.0 で提供しています。

関連する実装・実測ログは以下にもまとめています。

- [ds4 Metal hacks](/labs/ds4-metal/)
- [DeepSeek-V4.1 の投機的ソフトシンクを常用化する（分離 KV キャッシュ・決定論モード・M3 Ultra 実測速度まとめ）](/essays/deepseek-v41-speculative-soft-thinking-daily-use/)
- [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/)
- [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/)
