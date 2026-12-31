# SchedLab — CPU Scheduling & Workload Analysis

An independent research-oriented extension of the original CPU Scheduler Simulation coursework by Armita Mehri Some'e (Shahid Beheshti University).

**[Research report](research/REPORT.md) · [Raw experimental data](research/results/runs.csv) · [Summary statistics](research/results/summary.json)**

SchedLab models a single CPU with alternating CPU/I/O bursts, configurable dispatch overhead and seven policies: FCFS, SJF, SRTF, Round Robin, non-preemptive Priority, preemptive Priority, and MLFQ. The same deterministic engine runs the experiments and the browser demo; no backend or external services are required.

## Quick start

Requires Node.js 20 or later (no npm dependencies).

```sh
node --test tests/schedlab.test.mjs
node research/experiments.mjs
python -m http.server 8000 --directory demo
```

Open http://localhost:8000. To regenerate the demo assets after modifying the engine or experiments:

```sh
node research/build-demo.mjs
```

The original Python coursework (src/, experiments/, tests/, docs/report/) is preserved for historical reference; the research edition uses the independent JavaScript implementation in research/. The original Python entrypoints and tests have not been revalidated. This is a simulation, not a production operating-system scheduler.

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
