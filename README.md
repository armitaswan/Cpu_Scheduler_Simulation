# SchedLab — CPU Scheduling & Workload Analysis

An independent research-oriented extension of the original CPU Scheduler Simulation coursework by Armita Mehri Some'e (Shahid Beheshti University).

**[Live demo](https://schedlab-armita.mahditk.chatgpt.site) · [Research report](research/REPORT.md) · [Raw experimental data](research/results/runs.csv) · [Summary statistics](research/results/summary.json)**

SchedLab models a single CPU with alternating CPU/I/O bursts, configurable dispatch overhead and seven policies: FCFS, SJF, SRTF, Round Robin, non-preemptive Priority, preemptive Priority, and MLFQ. The same deterministic engine runs the experiments and the browser demo; no backend or external services are required.

## Quick start

Requires Node.js 22 or later (no npm dependencies).

```sh
node --test tests/schedlab.test.mjs
node research/experiments.mjs
python -m http.server 8000 --directory demo
```

Open http://localhost:8000. To regenerate the demo assets after modifying the engine or experiments:

```sh
node research/build-demo.mjs
```

The original Python coursework (src/, experiments/, tests/, docs/report/) is preserved for historical reference; the research edition uses the independent JavaScript implementation in research/. The original Python implementation is superseded and not part of the supported release; see the legacy audit below. This is a simulation, not a production operating-system scheduler.

## Research questions

- How do latency, utilization and normalized fairness trade off across workload profiles?
- How do RR quantum and dispatch overhead interact?
- How does event count scale as the workload grows?

The reproducible study comprises 1,940 runs with common random seeds: 1,050 baseline runs, 540 RR sensitivity runs and 350 scale runs. All workloads are synthetic, not measured production traces. Results and assumptions are discussed in the report.

## Architecture

- `research/engine.mjs`: pure event-driven engine and seeded workload generator.
- `research/experiments.mjs`: deterministic experiment runner and paired confidence intervals.
- `research/results/`: machine-readable raw and summary evidence.
- `tests/schedlab.test.mjs`: hand traces, independent unit-tick oracle, invariants.
- `demo/`: static interactive dashboard with identical engine and results.
- `src/`, `experiments/`, `docs/report/`: preserved original Python coursework.

## Authorship

Original coursework by Armita Mehri Some'e. Research edition developed with AI-assisted implementation and verification; review the methodology, assumptions and code before presenting it as your work. No claim of peer review or real operating-system performance is made.

## Real workload extension

[Trace evaluation](research/REPORT.md#external-trace-driven-evaluation-extension) uses 1,727 filtered jobs from two historical production HPC traces, CTC-SP2 (1,058 jobs with measured CPU service) and KTH-SP2 (669 jobs with wallclock runtime proxy). Six windows, 144 replay-style simulations, five policies. Total experiments: **2,084**. These are counterfactual single-core simulations and do not reproduce actual kernel behavior.

```sh
node research/trace-experiments.mjs
node research/build-demo.mjs
```

[Trace data](research/data/trace_jobs.csv) · [Provenance](research/data/provenance.json) · [Trace runs](research/results/trace_runs.csv) · [Trace summary](research/results/trace_summary.json). The exact sources, source rows and filters are recorded; see the report for interpretation and limitations.

## Legacy audit

The archived Python code remains unchanged on purpose. A separate audit reproduced an import failure (`field` missing in `src/event.py`); with that import temporarily corrected in a scratch copy, 40 legacy tests ran, with 22 passing, 6 failures and 12 errors. The failures include inconsistent ready queues, scheduler initialization and workload boundaries. The research edition is the replacement, not a compatibility patch over that legacy engine. Its own CI explicitly runs the supported Node test suite and both experiment pipelines.
