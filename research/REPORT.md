# SchedLab: Experimental Analysis of CPU Scheduling Policies

Armita Mehri Some'e — Computer Science, Shahid Beheshti University  
Research edition | December 2026

## Abstract

We compare seven classical scheduling policies in a deterministic single-core discrete-event simulator. Three experiments use matched synthetic workloads to examine scheduling trade-offs, quantum sensitivity and scenario-size scaling. The engine and interactive demo share the same implementation. The goal is educational comparative analysis rather than prediction of real kernel performance.

## Model and method

A process has an integer arrival timestamp, a priority (smaller means more urgent), and an odd-length sequence of alternating positive CPU and I/O durations. A single CPU executes one process at a time; I/O devices are modeled as infinitely parallel delays. Each dispatch, including the first and resumption after idle, adds a configurable fixed cost; the scheduler selects at the end of dispatch overhead, allowing intervening arrivals to affect selection. This deliberately models dispatch overhead rather than physical context switches only.

The event calendar advances to the earliest external arrival, I/O completion, CPU completion, quantum expiry, dispatch completion or MLFQ boost. Same-time external events are admitted in calendar insertion order before a CPU completion or requeue; completion takes precedence over quantum expiry. Exact ties preserve the current process for preemptive policies and ready insertion order on selection. SJF/SRTF are clairvoyant with respect to the current CPU burst; they are idealized comparators. MLFQ uses queues with 4/8/16 ms quanta, demotes after a full quantum, resets I/O-returning jobs to the top queue, retains the remaining quantum on higher-level preemption and globally boosts active ready/running jobs every 40 ms. This is an explicit educational MLFQ variant, not a claim of canonical kernel behavior.

### Metrics

For process i, A = arrival, F = finish, B = total CPU demand, I = total I/O delay, S = first execution:
- turnaround T = F − A
- waiting W = T − B − I (measured directly from ready intervals)
- response R = S − A
- normalized slowdown = T/(B+I), including I/O in the ideal service requirement
- utilization = useful CPU time / makespan; throughput = completed processes / simulated ms
- p95 waiting uses the nearest-rank definition (ceil(0.95n))
- Jain's index J = (sum e_i)^2/(n sum e_i^2), with e_i = (B+I)/T. This captures equality of normalized service efficiency; equality alone does not imply good latency.

The implementation uses arrays and sorting, not a heap; selection takes O(r log r) for r ready jobs, event insertion O(e log e) for e pending external events, array removal can cost O(e), and scanning for preemption costs O(r). Event count does not imply measured runtime complexity. Storage is O(n + b + t) for n jobs, b input bursts, and t timeline segments.

## Experimental design

The seeded 32-bit LCG and integer distributions are defined in engine.mjs. Seeds 0–29 generate independent scenario instances per profile; **the same workload is reused across policies and parameter settings**. Baseline: 5 profiles × 30 seeds × 7 policies = 1,050 runs; 30 jobs, RR quantum 4 ms, dispatch cost 1 ms. Sensitivity: 30 seeds × 6 quanta × 3 costs = 540 runs, mixed profile. Scale: 10 seeds × 5 sizes (10, 50, 100, 250, 500) × 7 policies = 350 runs. Total 1,940 runs. Reported values average per-run metrics, not pooled processes. The summary records sample standard deviations and nominal paired 95% t intervals for mean waiting-time differences against FCFS (df=29, t≈2.045). These intervals are exploratory, not adjusted for multiple comparisons. No claims of representativeness or statistical independence within a workload are made.

## Results

### Mixed baseline (30 matched seeds)

| Policy | Mean wait (ms) | Mean response (ms) | Utilization | Jain index |
|---|---:|---:|---:|---:|
| FCFS | 293.99 | 159.32 | 0.880 | 0.413 |
| SJF | 162.69 | 141.33 | 0.880 | 0.540 |
| SRTF | 164.56 | 138.93 | 0.872 | 0.524 |
| RR | 359.39 | 56.28 | 0.764 | 0.797 |
| Priority | 234.38 | 198.48 | 0.871 | 0.449 |
| Priority-P | 235.16 | 185.93 | 0.865 | 0.434 |
| MLFQ | 360.57 | 54.59 | 0.761 | 0.799 |

Paired mean waiting differences relative to FCFS; negative favors the comparator.

| Policy | Difference (ms) | Nominal 95% CI |
|---|---:|---:|
| SJF | -131.30 | [-139.88, -122.71] |
| SRTF | -129.43 | [-138.13, -120.73] |
| RR | 65.40 | [55.64, 75.17] |
| Priority | -59.61 | [-66.29, -52.93] |
| Priority-P | -58.83 | [-66.00, -51.67] |
| MLFQ | 66.58 | [56.34, 76.83] |

### Round Robin sensitivity (mixed)

| Quantum (ms) | Response with cost 1 (ms) | Utilization with cost 1 |
|---:|---:|---:|
| 1 | 27.01 | 0.500 |
| 2 | 37.88 | 0.649 |
| 4 | 56.28 | 0.764 |
| 8 | 81.49 | 0.828 |
| 16 | 118.99 | 0.859 |
| 32 | 157.05 | 0.876 |

### Scaling: average event count

| Jobs | FCFS | RR | MLFQ |
|---:|---:|---:|---:|
| 10 | 61.1 | 99.0 | 98.0 |
| 50 | 272.9 | 515.7 | 530.5 |
| 100 | 530.2 | 1039.2 | 1068.2 |
| 250 | 1331.5 | 2587.2 | 2663.1 |
| 500 | 2658.6 | 5180.2 | 5335.7 |

## Interpretation

In the mixed baseline, SJF has lower mean waiting than SRTF under modeled dispatch costs: preemption is not free, and the workload contains I/O bursts, so the classic zero-cost single-burst optimality argument is not directly applicable. RR/MLFQ improve first response and normalized fairness while incurring greater dispatch overhead and lower useful utilization. A smaller RR quantum reduces response time but can consume a larger fraction of time in overhead. The scale experiment measures event counts, not physical CPU time or asymptotic proof.

## Verification

26 automated tests passed in Node.js 24.24.0. Six policies were compared against an independent CPU-only unit-tick oracle on 45 workloads each (270 comparisons). Each policy was also tested for accounting invariants on 100 mixed-profile workloads (700 cases): conservation of time, CPU demand, ready-wait identity, contiguous timeline and bounded fairness. Hand-computed traces cover preemption, round robin ties, dispatch selection, priority boost and I/O. The browser demo was opened and its policy and workload controls exercised; a separate mobile viewport test was not performed. These tests establish evidence for the stated model, not correctness for all inputs or real kernels.

## Limitations and future work

Synthetic distributions are not calibrated to production traces. No multicore scheduling, device queues, cache effects, real-time deadlines, dynamic priority aging for fixed-priority policies, or kernel-level benchmarks are modeled. The LCG is appropriate for reproducibility, not cryptography. The results are model-dependent; calibrated traces and a priority-queue implementation would be valuable future work.

## Background reading

- Silberschatz, Galvin & Gagne, *Operating System Concepts*, 10th ed., Wiley, 2018, CPU Scheduling.
- Arpaci-Dusseau & Arpaci-Dusseau, *Operating Systems: Three Easy Pieces*, chapters on CPU scheduling and MLFQ.
- Jain, Chiu & Hawe, *A Quantitative Measure of Fairness and Discrimination for Resource Allocation in Shared Computer Systems*, DEC Research Report TR-301, 1984.

These are background references, not external experimental data.

## External trace-driven evaluation (extension)

To test policy behavior beyond the synthetic distributions, we use historical production HPC logs from the [Parallel Workloads Archive](https://www.cs.huji.ac.il/labs/parallel/workload/logs.html), in the [Standard Workload Format](https://www.cs.huji.ac.il/labs/parallel/workload/swf.html). The exact cleaned copies are [CTC SP2](https://github.com/wrench-project/task_clustering_batch_datasets/blob/f349db7f7783333f668e79618da62f8714fd7f2c/workloads/ctc_sp2.swf) and [KTH SP2](https://github.com/wrench-project/task_clustering_batch_datasets/blob/f349db7f7783333f668e79618da62f8714fd7f2c/workloads/kth_sp2.swf), pinned to repository commit f349db7f7783333f668e79618da62f8714fd7f2c. The logs originally record jobs on IBM SP2 parallel computers in the 1990s; they are not OS scheduling traces.

### Sampling and transformation

Three fixed, non-overlapping line intervals (1–1000, 5001–6000, 10001–11000) per log were selected, counting header lines in source line numbers. Of 5,947 parsed records, 1,727 successful single-processor jobs with positive runtime and nonnegative submit time were retained. CTC additionally requires positive measured CPU time no greater than wall runtime. CTC has 1,058 jobs and KTH has 669; window counts and original blob hashes are in data/provenance.json. The committed CSV contains only the relevant numerical fields, not user/account IDs. The extraction script takes the pinned source files as inputs.

Within each window, submit time is shifted by the earliest retained submit timestamp; interarrival intervals are otherwise unchanged. CPU demand for CTC is ceil(recorded CPU seconds), which represents total CPU service for a one-processor job. KTH has missing CPU-time fields; recorded wallclock runtime is used as an explicit service proxy, with different interpretation. Each job is modeled as a single burst, with no observed I/O burst sequence. Priority is unavailable, so fixed-priority policies are excluded. Observed CPU demand gives SJF/SRTF perfect knowledge and is not a practical online prediction model.

Every window is simulated on one hypothetical CPU for five policies with three dispatch-cost settings (0, 1, 5 seconds, not measured kernel costs), 60-second RR quantum and MLFQ quanta 60/120/240 seconds with a 600-second boost. An additional RR sensitivity study tests 30/120/300-second quantum across those costs. That gives 90 baseline + 54 sensitivity = 144 runs. The existing 1,940 synthetic runs remain separate, for 2,084 total. Trace experiments use seconds, not the synthetic demo's milliseconds.

### Findings (dispatch cost 1 s, RR quantum 60 s)

| Source | Policy | Mean wait (h) | Mean response (h) | Mean window utilization |
|---|---|---:|---:|---:|
| KTH-SP2 | FCFS | 109.05 | 109.05 | 0.858 |
| KTH-SP2 | SJF | 50.54 | 50.54 | 0.858 |
| KTH-SP2 | SRTF | 49.80 | 49.20 | 0.858 |
| KTH-SP2 | RR | 116.38 | 0.74 | 0.845 |
| KTH-SP2 | MLFQ | 116.38 | 0.71 | 0.846 |
| CTC-SP2 | FCFS | 592.54 | 592.54 | 0.999 |
| CTC-SP2 | SJF | 175.23 | 175.23 | 0.999 |
| CTC-SP2 | SRTF | 174.58 | 173.79 | 0.999 |
| CTC-SP2 | RR | 372.42 | 1.79 | 0.983 |
| CTC-SP2 | MLFQ | 372.57 | 1.75 | 0.983 |

Mean waiting and response pool jobs across the three windows via job-count weighting; other reported metrics are job-count-weighted averages of window metrics rather than pooled utilization or pooled percentiles. The raw CSV gives every window result. Window minimum and maximum are also included in the JSON summary. With only three selected windows per dataset, no significance claim or confidence interval is made.

CTC SRTF lowers pooled mean waiting substantially relative to FCFS, whereas RR and MLFQ dramatically lower first response under these assumptions. KTH shows a similar trade-off but represents a wall-time proxy, not measured service. The large waiting times occur because production multi-processor arrivals are projected onto a single CPU, which is heavily overloaded. They are simulated counterfactuals, NOT the original recorded queue delays or evidence about actual SP2 or modern Linux scheduling. The trace selection excludes failed jobs and multi-processor jobs and is not representative of the full logs. A production-grade evaluation would need multicore/device models, measured dispatch overhead and true runnable/blocking traces.

### Legacy audit (extension)

Running the original Python suite in an isolated scratch copy exposed a missing import of dataclasses.field. After a temporary import-only repair, 40 tests were discovered: 22 passed, 6 failed, and 12 errored. These are known limitations of the historical coursework, not failures of the replacement engine; the original files are preserved, unsupported, and excluded from the research-edition CI. The 26 research-edition tests passed again and every trace simulation checks accounting invariants.
