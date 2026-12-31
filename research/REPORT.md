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
