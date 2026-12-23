---
title: "DeepSeek-V4.1-Flash-1214 を M3 Ultra で実測比較する（ds4 と TensorFold）"
description: >
  Mac Studio（M3 Ultra / 512 GiB）で DeepSeek-V4.1-Flash-1214 を ds4（MXFP4 GGUF）と TensorFold（SiOQ-L0-msimd + DSpark MTP）で測り比べた記録。素のデコードは ds4 が約 22% 速く、DSpark MTP を有効にすると TensorFold が最大 2.15 倍（87.6 tok/s）になった。
type: "essay"
published: 2026-12-17T06:53:00+09:00
status: "stable"
featured: false
tags:
  - llm
  - inference
  - apple-silicon
  - benchmark
language: "ja"
---

> 2026 年 12 月 15 日の実測記録です。
> この TensorFold 環境を使って量子誤り訂正のバグ修正を試した記録は [ローカル LLM に量子誤り訂正の「距離 2 バグ」を直させてみた](/essays/local-llm-ftqc-d2-to-d3/)、推論エンジン側の改造は [ds4 Metal hacks](/labs/ds4-metal/)、理論側のノートは [Local LLM Inference Lab](/books/local-llm-inference-lab/) にまとめています。

Mac Studio（Apple M3 Ultra / 512 GiB Unified Memory）の上で、`DeepSeek-V4.1-Flash-1214` を [ds4](https://github.com/antirez/ds4)（MXFP4 GGUF）と TensorFold（`sioq` ブランチ / `SiOQ-L0-msimd` + DSpark MTP）で測り比べました。

投機デコードを使わない素のデコードと prefill 速度、メモリ消費では `ds4` が優位で、DSpark MTP を有効にしたデコード速度では TensorFold が最大 2.15 倍（87.64 tok/s）になりました。また、TensorFold の Plain 出力と DSpark MTP 出力は、全 7 ケースで SHA-256 ハッシュ・本文・reasoning すべて一致しています。

---

## 1. 実測環境と計測条件

- ホスト: Mac Studio Apple M3 Ultra（512 GiB Unified Memory）
- 共通設定: 単一セッション（`ds4`: `--ctx 65536 --batched-session 1` / `TensorFold`: `--context 65536 --parallel 1 --prompt-cache-gib 4`）、`temperature=0`、`top_p=1.0`、SSE ストリーミング計測
- 比較対象:
  - `ds4`（`main` `9954874`）: `ds4-server` + `DeepSeek-V4.1-Flash-1214-MXFP4-experts.gguf`（467 GiB、MXFP4 expert＋Q8 等混在、Engram ディスク参照）
  - `TensorFold`（`sioq` ブランチ）: `tensorfold-dsv41` + `DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd`（287 GiB、20 シャード、`L0` ロスレス＋3 層 DSpark MTP 同梱）＋ `DeepSeek-V4.1-Flash-1214-engram`（189 GiB、NVMe 参照）

---

## 2. 比較結果

| 項目 | `ds4` (`1214-MXFP4` GGUF) | `TensorFold` (`SiOQ-L0-msimd` Plain) | `TensorFold` (`SiOQ-L0-msimd` + DSpark MTP) |
|---|---:|---:|---:|
| モデル占有容量（ディスク） | 467 GiB | 476 GiB *(本体 287G + Engram 189G)* | 同左 |
| サーバー起動時間 | 5.10 秒 *(結合直後キャッシュ残存)* | 96.49 秒 *(初回コールド)* | 8.15 秒 *(ウォーム時)* |
| システム wired ピーク | 291.81 GiB | 296.18 GiB | 305.12 GiB |
| プロセス RSS ピーク | 2.01 GiB | 7.75 GiB | 15.92 GiB |
| Decode: Python コード (`code_256`) | 40.79 tok/s | 33.47 tok/s | 87.64 tok/s *(受諾 202/239, 2.15× vs ds4)* |
| Decode: 数学 (`math_256`) | 41.05 tok/s | 33.35 tok/s | 84.45 tok/s *(受諾 200/266, 2.06× vs ds4)* |
| Decode: 日本語解説 (`ja_256`) | 41.02 tok/s | 33.37 tok/s | 50.39 tok/s *(受諾 133/247, 1.23× vs ds4)* |
| Decode: Thinking (`think_384`) | 41.18 tok/s | 33.38 tok/s | 77.74 tok/s *(受諾 286/381, 1.89× vs ds4)* |
| Prefill: NIAH ~10.5K tok (`niah_8k`) | 618.05 tok/s (`ttft=16.98s`) | 600.48 tok/s (`ttft=17.45s`) | 600.04 tok/s (`ttft=17.46s`) |
| Prefill: NIAH ~42.5K tok (`niah_32k`) | 687.31 tok/s (`ttft=62.04s`) | 631.46 tok/s\* (`ttft=60.56s`) | 630.92 tok/s\* (`ttft=60.61s`) |
| NIAH 8K / 32K 正答 (`84920317` / `37195042`) | PASS / PASS | PASS / PASS | PASS / PASS |

*\*`TensorFold` の `niah_32k`（`42,336` tok）は直前の `niah_8k` との先頭一致により `4,096` tok が `--prompt-cache-gib 4` にキャッシュヒットしたため、実計算 `38,240` tok を TTFT で割った実効 prefill 速度を表示している（未補正の総トークン比は `699.1 / 698.5 tok/s`）。*

### 実測から分かったこと

1. 素のデコード（非投機）は `ds4` が約 22% 速い（41.0 vs 33.4 tok/s）。1 トークンずつの生成速度に加えて、メモリ消費（wired 291.8 GiB / RSS 2.01 GiB）でも `ds4` の GGUF 経路が有利でした。
2. DSpark MTP 有効時のデコードは `TensorFold` が速く、50〜88 tok/s が出ます。`SiOQ-L0-msimd` は 1214 用の DSpark ドラフタを同梱しており、コード・数学・Thinking（英語）では 78〜88 tok/s（`ds4` の 1.9〜2.15 倍）、日本語でも 50.4 tok/s（`ds4` の 1.23 倍）になりました。`TensorFold` の Plain 出力と DSpark MTP 出力は、全 7 ケースで SHA-256 ハッシュ・本文・reasoning すべて 0-byte 完全一致でした。
3. Prefill 速度は `ds4` が約 9% 速く（42K 文脈で 687.3 vs 631.5 tok/s）、NIAH（8K / 32K）は両者とも 100% 正答でした。`math_256` は両エンジンで 708 文字すべて一致しています。

---

## 3. TensorFold（SiOQ-L0-msimd + DSpark MTP）の動かし方

### API サーバーの起動

M3 Ultra 512 GiB 向けの環境変数を付けて起動します。`--no-drafts` を付けない限り、同梱の DSpark MTP が自動で有効になります。

```sh
TF_EXPERIMENTAL=deepseek \
TF_DSV41_M3_OPT=1 \
TF_DSV41_PREFILL_PIECES=1 \
TF_DSV41_SAMPLED_CAL=1 \
TF_DSV41_LOOKUP_PLAN=1 \
TF_DSV41_CALIB=measure \
TF_DSV41_DRAFT_TEMP_SCALE=0.8 \
TF_DSV41_DRAFT_PLAIN_STREAMS=0 \
TF_DSV41_ENGRAM_DIR=/path/to/DeepSeek-V4.1-Flash-1214-engram \
TF_DSV41_ASSETS=/path/to/DeepSeek-V4.1-Flash-1214-engram \
TF_DSV41_ENGRAM_CACHE=4194304 \
TF_DSV41_ENGRAM_READERS=32 \
./zig-out/bin/tensorfold-dsv41 serve \
  /path/to/DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd \
  --host 127.0.0.1 --port 8012 \
  --parallel 1 --context 65536 --prompt-cache-gib 4 \
  --no-update-check
```

主なオプションは次のとおりです。

- 画像入力（Vision）を有効にする場合: `--vision --vision-max-images 16` を追加
- 長文・並列処理を使う場合（例: 最大 4 並列、8 GiB プロンプトキャッシュ）: `--parallel 4 --context 262144 --prompt-cache-gib 8` に変更
- DSpark MTP を無効にして Plain 実行する場合: `--no-drafts` を追加

### API の動作確認

```sh
# モデル一覧
curl -fsS http://127.0.0.1:8012/v1/models

# 通常応答（thinking あり・デフォルト）
curl -fsS http://127.0.0.1:8012/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd",
    "messages": [{"role": "user", "content": "自己紹介を一文でお願いします。"}],
    "max_tokens": 256,
    "temperature": 0
  }'

# 非思考モード（高速応答向け）
curl -fsS http://127.0.0.1:8012/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "DeepSeek-V4.1-Flash-1214-SiOQ-L0-msimd",
    "messages": [{"role": "user", "content": "自己紹介を一文でお願いします。"}],
    "reasoning_effort": "none",
    "thinking": {"type": "disabled"},
    "max_tokens": 128,
    "temperature": 0
  }'
```

### 運用上の注意点

- 単独起動: 約 296〜305 GiB の wired メモリを使うため、`ds4-server` と同時には起動しません。切り替えるときは実行中のサーバーを先に止めてから起動します。
- 起動時間: OS ページキャッシュが空の初回コールド起動時は約 90〜100 秒、キャッシュが効いている再起動時は約 8 秒で起動します。
- 構造化出力と `tool_choice: "required"`: `xgrammar v0.2.8` から `zig build grammar -Dxgrammar=<xgrammar-dir>` でビルドした `libtfgrammar.dylib` を `zig-out/lib/` へ配置し、`deepseek_v41` Metal バックエンド（`metal/target.zig`, `metal/pick.zig`, `metal/early.zig`, `draft/lane_steps.zig`, `serve_lanes.zig` など）に文法マスクを組み込むことで、`response_format`（`json_schema` / `json_object`）および `tool_choice: "required"` が利用できます。
- ビルド手順（Zig 0.17.0 を使用）:
  ```sh
  zig build dsv41-metal-serve -Doptimize=ReleaseFast
  ```

---

## 4. 参考: ds4（MXFP4 GGUF）の起動コマンド

```sh
./ds4-server --metal \
  -m /path/to/DeepSeek-V4.1-Flash-1214-MXFP4-experts.gguf \
  --ctx 65536 --host 127.0.0.1 --port 8011 --batched-session 1
```

---

<small>続き: [TensorFold SiOQ v0.9.8 の Prefill 高速化と 2 件のバグ修正（ds4 との再比較）](/essays/deepseek-v41-tensorfold-v098-prefill-and-fixes/)。</small>
