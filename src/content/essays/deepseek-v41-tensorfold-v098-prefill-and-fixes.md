---
title: "TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）"
description: >
  Mac Studio（M3 Ultra / 512 GiB）で DeepSeek-V4.1-Flash-1214 の最新 ds4 と TensorFold-sioq（SiOQ v0.9.8）を再比較した記録。TensorFold の Prefill が最大 938 tok/s まで伸びて ds4 を逆転した一方、長文検索（NIAH）が破綻するバグとステップ実行時の制約欠落を見つけ、上流へ修正 PR を出してマージされた。
type: "essay"
published: 2026-12-23T10:46:00+09:00
status: "stable"
featured: false
tags:
  - llm
  - inference
  - apple-silicon
  - benchmark
  - debugging
language: "ja"
---

> この記事は [DeepSeek-V4.1-Flash-1214 を M3 Ultra で実測比較する（ds4 と TensorFold）](/essays/deepseek-v41-ds4-vs-tensorfold/) の続き（2026 年 12 月 22〜23 日の再計測と修正の記録）です。
> 推論エンジン側の改造は [ds4 Metal hacks](/labs/ds4-metal/)、この環境で量子誤り訂正のバグ修正を試した記録は [ローカル LLM に量子誤り訂正の「距離 2 バグ」を直させてみた](/essays/local-llm-ftqc-d2-to-d3/) にまとめています。

12 月 15 日の比較から約 1 週間後、両エンジンを最新版（`ds4` `dd23541` と `TensorFold-sioq` `e0987c7d` / SiOQ v0.9.8）に更新して再計測しました。

結果として、TensorFold の Prefill が +35〜48% 伸びて `ds4` を逆転しました。一方で、その最新版の検証中に長文検索（NIAH 8K / 32K）が 100% 失敗するバグと、ステップ実行時の Structured Output / logprobs 欠落が見つかりました。修正パッチと回帰テストを上流（`gilby/TensorFold`）へ送ったところ、2 件とも `sioq` ブランチへマージされています。

---

## 1. 最新版の再比較（`ds4` `dd23541` vs `TensorFold-sioq` `e0987c7d` + 修正）

2026 年 12 月 22 日に、Mac Studio（M3 Ultra / 512 GiB）を再起動した直後のフル帯域状態（Metal blit 756.6 GB/s）で、前編と同じ 7 ケースを再計測しました。設定は単一セッション（`--ctx 65536` / `--context 65536`）、`temperature=0`、`top_p=1.0` です。

| 項目 | `ds4` (`main` `dd23541`) | 12/15比 | `TensorFold-sioq` (`e0987c7d` + DSpark MTP) | 12/15比 | vs `ds4` |
|---|---:|---:|---:|---:|---:|
| サーバー起動時間（コールド） | 82.72 秒 | — | 90.99 秒 | −5.7% | — |
| システム wired ピーク | 292.76 GiB | +0.95 GiB | 304.00 GiB | −1.12 GiB | — |
| プロセス RSS ピーク | 2.01 GiB | ±0 | 15.35 GiB | −0.57 GiB | — |
| Decode: Python コード (`code_256`) | 41.67 tok/s | +2.2% | 89.83 tok/s | +2.5% | 2.16× |
| Decode: 数学 (`math_256`) | 41.61 tok/s | +1.4% | 83.27 tok/s | −1.4% | 2.00× |
| Decode: 日本語解説 (`ja_256`) | 41.59 tok/s | +1.4% | 51.89 tok/s | +3.0% | 1.25× |
| Decode: Thinking (`think_384`) | 41.73 tok/s | +1.3% | 71.21 tok/s | −8.4% | 1.71× |
| Prefill: NIAH ~10.5K tok (`niah_8k`) | 587.89 tok/s (`17.86s`) | −4.9% | 814.22 tok/s (`12.87s`) | +35.7% | 1.38× |
| Prefill: NIAH ~42.5K tok (`niah_32k`) | 646.93 tok/s (`65.91s`) | −5.9% | 938.67 tok/s\* (`45.10s`) | +48.8%\*\* | 1.45× |
| NIAH 8K / 32K 正答 (`84920317` / `37195042`) | PASS / PASS | — | PASS / PASS *(修正適用後)* | — | — |

*\*`TensorFold-sioq` の `niah_32k`（`42,336` tok）は直前リクエストとの先頭一致で `4,096` tok キャッシュヒットする可能性あり（未補正総トークン比 `938.67 tok/s`、4,096 tok 差引換算でも `847.86 tok/s`）。*  
*\*\*12/15 補正値 `630.92 tok/s` に対して差引換算 `847.86 tok/s` は +34.4%、未補正比 `698.5 → 938.67 tok/s` も +34.4%。*

---

## 2. TensorFold の Prefill が +35〜48% 速くなった理由（`82fddc8b` → `e0987c7d`）

M3 Ultra の実稼働経路で効いていた主な変更は、次の 5 点です。

1. `csa2_sgmm`（Metal 3.2 `simdgroup_matrix` 疎 CSA2 Attention）の M3 Ultra デフォルト有効化（`pipelines.zig`, `csa2_sgmm.zig` / `csa2_sgmm.metal`, `531c6a6d`）。スカラーの `attn.encodePrompt` から M3 Ultra でも動く純 Metal 3.2 `simdgroup_matrix` 経路へ移っています（起動ログ: `prompt_attn=sgmm`）。
2. FP8 Dense Prefill の M3 向け BF16 Threadgroup ステージング（`TF_DSV41_M3_BF16_STAGE=1` デフォルト ON、`fp8_mma.zig` / `fp8_mma.metal`, `531c6a6d`）。`threadgroup float` を `threadgroup bfloat`（`tf_dsv41_mma_pair_bf16`）へ変更し、E4M3 × UE8M0 → BF16 のビット完全表現を保ったまま threadgroup SRAM 使用量を半分にしてオキュパンシを上げています。
3. Concurrent Prefill MoE（`moeConcurrent` / `TF_DSV41_PREFILL_MOE_CONCURRENT` デフォルト ON、`prompt_layer.zig`, `531c6a6d`）。`.concurrent` compute command encoder と明示バリアを使い、Shared Expert（`w1 / w3 / swiglu / w2`）と Routed Experts を並列オーバーラップ実行しています。
4. 長文 CSA2 Top-512 選択の 2 段階並列化（`topk_part` / `topk_merge`、`index.zig` / `index.metal`, `392a1f0f` / `2710e236`）。長文キーの top-512 選択をステージ分割して並列化し、特に 32K 以上のボトルネックを抑えています。
5. その他の周辺最適化。P10 層間圧縮 KV ギャザー再利用（`kv_gather`、`prompt_layer.zig`）、64 行以下プロジェクションの decode カーネルルーティング（`TF_DSV41_PROMPT_SMALL_PROJ` デフォルト ON、`prompt_layer.zig`）、`engram_io` の O(1) 参照最適化（`7809f58b`）。

---

## 3. SiOQ v0.9.8（`e0987c7d`）で見つかった 2 件の上流バグと修正

### 3.1 Metal Prefill `compress()` の indexer key 書き込みとバリアの欠落（Critical）

`gilby/TensorFold` のコミット `531c6a6d`（SiOQ v0.9.8 マージ）で混入し、`e0987c7d` 時点でも残っていたバグです。親コミット `b0102837a` と上流 `ashhart/TensorFold@main` には正しい処理が残っていました。

`compress()` に `if (kv.q5Enabled()) { cp.q5Pack(...); } else { cp.fp4rt(...); }` の分岐を入れた際、`ix_wk` で `s.ik` に射影した後の以下の処理が誤って消えていました。

1. `g.rmsnorm(gp, e, s.ik, w.ix_k_norm.?, s.ikn, ...)`
2. `g.rope(gp, e, s.ikn, s.ikr, cpos, table, ...)`
3. `cp.fp4pack(&x.p.compress, e, s.ikr, keys, keys, ...)`（`region.keys` への書き込み）
4. 各依存ステージ間の `e.barrier()`

そのため prefill 中に `region.keys` が全ゼロのままになり、CSA2 indexer のスコアがすべて `0.0` になっていました。`topk512` のタイブレークが常に先頭 512 個の圧縮キー（文書冒頭）＋直近 128 トークンのスライディングウィンドウを選ぶため、文書中盤の情報が完全に見えなくなっていました。修正前は `niah_8k` / `niah_32k` とも冒頭のテキスト（*I Promessi Sposi* の序文）しか答えられず `FAIL` でした。

`zig/src/families/deepseek_v41/metal/prompt_layer.zig` への修正差分は次のとおりです。

```diff
diff --git a/zig/src/families/deepseek_v41/metal/prompt_layer.zig b/zig/src/families/deepseek_v41/metal/prompt_layer.zig
index 8dc2cc60..8e801cf2 100644
--- a/zig/src/families/deepseek_v41/metal/prompt_layer.zig
+++ b/zig/src/families/deepseek_v41/metal/prompt_layer.zig
@@ -536,12 +536,20 @@ fn compress(x: *const Px, e: mtl.ComputeEncoder, w: *const weights.Layer, ratio:
     const IXD = c.index_dim;
     try half(x, e, latn, w, "ix_wk", x.at(s.ik, from, 2 * IXD), n, D, IXD, false);
     try g.rope(gp, e, latn, x.at(s.latr, from, 2 * D), cpos, table, n, 1, D, @intCast(x.tables.positions));
+    e.barrier();
+    g.rmsnorm(gp, e, x.at(s.ik, from, 2 * IXD), w.ix_k_norm.?, x.at(s.ikn, from, 2 * IXD), n, IXD, c.eps);
+    const keys = kv.keysRef(region);
     if (kv.q5Enabled()) {
         const mu: ?Ref = if (x.kv_mean) |km| .{ .buf = km, .off = @as(usize, w.layer) * D * 4 } else null;
         cp.q5Pack(&x.p.compress, e, x.at(s.latr, from, 2 * D), kv.poolRef(region), whole(region.sink.?), dest, mu, n, D, kv.q5_sink_rows);
     } else {
         cp.fp4rt(&x.p.compress, e, x.at(s.latr, from, 2 * D), kv.poolRef(region), dest, n, D);
     }
+    e.barrier();
+    try g.rope(gp, e, x.at(s.ikn, from, 2 * IXD), x.at(s.ikr, from, 2 * IXD), cpos, table, n, 1, IXD, @intCast(x.tables.positions));
+    e.barrier();
+    cp.fp4pack(&x.p.compress, e, x.at(s.ikr, from, 2 * IXD), keys, keys, n, .{ .blocks = IXD / 32, .in_stride = IXD, .code_row = 68, .scale_row = 68, .scale_off = IXD / 2, .dest = dest });
+    e.barrier();
 }
```

実モデル（`DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd`、`temperature=0`）での検証結果です。

| テストケース | 修正前 (`e0987c7d` + DSpark MTP) | 修正後 Plain | 修正後 DSpark MTP |
|---|---|---|---|
| `niah_8k` (`10,479` tok, 正解 `84920317`) | FAIL（*"The document you shared is the introduction to I Promessi Sposi..."*） | PASS (`84920317`) | PASS (`84920317`) |
| `niah_32k` (`42,336` tok, 正解 `37195042`) | FAIL（*"an excerpt from I Promessi Sposi..."*） | PASS (`37195042`) | PASS (`37195042`) |

修正後は全 7 ベンチマークケースで Plain と DSpark MTP の出力（本文・reasoning）が 0-byte 完全一致しました。`prompt_test.zig`（`TF_DSV41_CSA2_SGMM=0` で `simdgroup_matrix` の丸め差だけを除き、スカラー decode と 0-byte 比較）も 9/9 PASS しています。

### 3.2 `lane_steps.prefillStep()` の `firstMask` / `scoredPrompt` 欠落（High）

こちらは上流 `ashhart/TensorFold@main` の `lane_steps.zig` にも同じ欠落が残っていた既存の実装差異です。

`lanes.zig` の `finish()` / `join()` は `firstMask` と、`s.logprobs` 指定時の `scoredPrompt` を呼びます。一方、`TF_DSV41_PREFILL_PIECES=1`（または `--decode-share > 0`、`Options.steps = true`）時に通る `lane_steps.zig` の `prefillStep()` は、それらを呼ばず `x.target.finish()` を直接呼んでいました。そのためステップ実行時に、Structured Output の初回トークン制約と初回トークン logprobs が抜けていました。

`zig/src/families/deepseek_v41/draft/lane_steps.zig` の差分は次のとおりです。

```diff
diff --git a/zig/src/families/deepseek_v41/draft/lane_steps.zig b/zig/src/families/deepseek_v41/draft/lane_steps.zig
index b306a12c..c890a9e1 100644
--- a/zig/src/families/deepseek_v41/draft/lane_steps.zig
+++ b/zig/src/families/deepseek_v41/draft/lane_steps.zig
@@ -1,6 +1,7 @@
 //! Backend.prefill_step over a target's begin / piece / finish (Options.steps): the lane host's rounds between steps.
 const lanes = @import("lanes");
 const ln = @import("lanes.zig");
+const first_mask = @import("lanes_first.zig");
 const Stream = lanes.Stream;
 
 /// A prompt step: begun on the first call, a piece of the step's rows while more are left, else `finish` on the rest.
@@ -20,7 +21,9 @@ pub fn prefillStep(ptr: *anyopaque, s: *Stream, max_rows: u32) anyerror!bool {
         s.fill_at.store(@intCast(st.len), .monotonic);
         return false;
     }
-    try x.finished(st, ids, try x.target.finish(st.slot, ids, s.sampling, ids.len));
+    try x.target.firstMask(st.slot, try first_mask.take(x, st, s));
+    const pick = if (s.logprobs) |k| try x.target.scoredPrompt(st.slot, ids, s.sampling, ids.len, k, &st.first_row, true) else try x.target.finish(st.slot, ids, s.sampling, ids.len);
+    try x.finished(st, ids, pick);
     s.fill_at.store(@intCast(ids.len), .monotonic);
     return true;
 }
```

あわせて次の回帰テスト 2 本を追加しました。

- `zig/src/families/deepseek_v41/draft/lanes_grammar_test.zig`: `runStepped()` ヘルパーを追加し、greedy / warm sampling の両方で 1 スロット・4 スロット並列とも `serial(cs)` と完全一致することを確認。
- `zig/src/families/deepseek_v41/logprob_pieces_test.zig`: `Options.steps = true` / `step_rows = 2` / `logprobs = 3` で `prefill_step` 経由の `firstRow` 取得と `scoredPrompt` 呼び出し回数を確認。

これらを含むホスト側テストは 81/81 PASS でした。なお `zig build test-dsv41-draft` 全体は、本修正とは無関係な既存の `zig/src/families/deepseek_v41/cone_test.zig:149`（`sessions_gpu.Sessions` に `tag()` が未定義）でコンパイル失敗するため、該当テストモジュールを直接 `zig test` で実行して確認しています。

---

## 4. 修正後バイナリの本番構成フルスピード再計測（2026-12-23）

再起動後のフルスピード状態で、普段使っている本番構成（`--parallel 2 --context 262144 --vision` + Structured Output 有効）にて修正後バイナリ（`tf-v098-mtp_fixed_fullspeed`）を再計測しました。

システム全体では、コールド起動 `142.4 秒`、wired ピーク `309.46 GiB`、RSS ピーク `17.86 GiB` で、Metal 4 の 10 秒警告は `0` 件でした。

| ケース | 入力 / 出力 tok | TTFT | 速度 | 結果 |
|---|---:|---:|---:|---|
| `code_256` | 53 / 256 | 0.55s | Decode 86.38 tok/s | — |
| `math_256` | 107 / 256 | 0.78s | Decode 83.64 tok/s | — |
| `ja_256` | 58 / 256 | 0.49s | Decode 51.39 tok/s | — |
| `think_384` | 63 / 384 *(reasoning 298)* | 0.75s | Decode 69.46 tok/s | — |
| `niah_8k` | 10,479 *(cached 2)* | 12.87s | Prefill 814.17 tok/s | PASS (`84920317`, `sha=09bf3cb284ed`) |
| `niah_32k` | 42,336 *(cached 2)* | 45.34s | Prefill 933.77 tok/s | PASS (`37195042`, `sha=e25f088ed46a`) |

`niah_32k` は `cached_tokens=2` とほぼプロンプトキャッシュが効いていない状態でも `933.77 tok/s`（`45.34s`）で完走しており、`compress()` の修正による速度低下はありませんでした。Structured Output 経路も `json_schema` が `83.4 tok/s`、`tool_choice: "required"` が `75.3 tok/s` で動作しています。

---

## 5. 上流 Issue / PR

- Issue（`gilby/sioq`）: [gilby/sioq#2](https://github.com/gilby/sioq/issues/2)（CLOSED）
- PR 1（`prompt_layer.zig`）: [gilby/TensorFold#43](https://github.com/gilby/TensorFold/pull/43)（`sioq` ブランチへマージ: `dc5d871c`）
- PR 2（`lane_steps.zig` + 回帰テスト）: [gilby/TensorFold#44](https://github.com/gilby/TensorFold/pull/44)（`sioq` ブランチへマージ: `cc9ffec7`）

---

<small>前の記事: [DeepSeek-V4.1-Flash-1214 を M3 Ultra で実測比較する（ds4 と TensorFold）](/essays/deepseek-v41-ds4-vs-tensorfold/) / 続き: [DeepSeek-V4.1 に追加学習なしの潜在空間 CoT（Soft Thinking + Marlin RMS 整合）を入れて DSpark MTP と比較する](/essays/deepseek-v41-soft-thinking-latentloop/) ・ [DeepSeek-V4.1 の Prefill を M3 Ultra の GPU と Apple Neural Engine で並列化する](/essays/deepseek-v41-tensorfold-ane-and-latentloop/)。</small>
