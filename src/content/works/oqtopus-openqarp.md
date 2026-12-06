---
title: "OpenQARP / OQTOPUS Cloud アダプタ"
description: >
  OpenQARP や Qiskit の回路を OQTOPUS Cloud に送り、測定分布と期待値を受け取る Python ライブラリ。Qiskit V2 の Sampler / Estimator に対応。
type: "lab"
published: 2026-10-28
status: "experimental"
featured: false
tags:
  - quantum
  - cloud
  - qiskit
  - oqtopus
language: "ja"
github: "https://github.com/forest1040/oqtopus-openqarp"
---

[OpenQARP](https://github.com/OpenQARP/openqarp) / Qiskit で書いた回路を、[oqtopus-client](https://github.com/oqtopus-team/oqtopus-client) 経由で
[OQTOPUS](/works/oqtopus/) Cloud に送信し、測定分布と期待値を取得するアダプタです。

- Qiskit V2 primitives の `BaseSamplerV2` / `BaseEstimatorV2` に対応
- 回路はパラメータを束縛してから OpenQASM 3 へシリアライズする。トランスパイル、ゲート分解、ルーティング、配置はすべてサーバ側に任せる
- Estimator は回路と observable 全体を 1 つの estimation ジョブとして送る。分解、グルーピング、測定回路の生成、期待値の集計はサーバ側の担当
- OpenQARP のサンプル 7 本を、OQTOPUS Cloud の `qulacs` デバイス（16 量子ビットのシミュレータ）で検証済み（2026-10-28）

```python
from oqtopus_client import OqtopusClient, OqtopusConfig
from qiskit import QuantumCircuit
from qiskit.quantum_info import SparsePauliOp
from openqarp_oqtopus.qiskit import OpenQARPOqtopusSamplerV2, OpenQARPOqtopusEstimatorV2

client = OqtopusClient(OqtopusConfig.from_file("default", path="~/.oqtopus"))

bell = QuantumCircuit(2)
bell.h(0)
bell.cx(0, 1)

sampler = OpenQARPOqtopusSamplerV2(device_id="qulacs", client=client, n_shots=1000)
measured = bell.copy()
measured.measure_all()
print(sampler.run([measured]).result()[0].data.meas.get_counts())  # {"00": 約500, "11": 約500}

estimator = OpenQARPOqtopusEstimatorV2(device_id="qulacs", client=client)
observable = SparsePauliOp.from_list([("ZZ", 1.0), ("XX", 0.5)])
print(estimator.run([(bell, observable)], precision=0.05).result()[0].data.evs)  # 1.5
```

「ローカルではできるだけ何もしない」のが設計方針です。
回路をどう実機に合わせるかはクラウド側（OQTOPUS のトランスパイラ）の仕事なので、手元で勝手に最適化しません。
