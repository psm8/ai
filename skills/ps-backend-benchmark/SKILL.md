---
name: ps-backend-benchmark
description: Benchmark backend services under realistic load and explain the results. Use when asked to load-test or benchmark a service, compare a legacy and a new implementation, find capacity limits or minimum resources, test resilience to a slow or failing dependency, or attribute CPU to code areas ("where do the gains come from").
argument-hint: The service(s) to compare, the decision the numbers feed, and any pass criteria already known
---

# Backend benchmark

The goal is a **defensible comparison**: numbers a skeptic can rerun and that hold up as ratios even when the
absolute values move on real hardware. Every step below serves that goal.

Leading words used throughout:

- **1×**: today's production traffic mix. All load is expressed as multiples of it.
- **ladder**: the sequence of load levels a side climbs.
- **knee**: the level where latency or errors bend upward.
- **row**: the single record each run appends.
- **rig limit**: a limit in the load generator, node or network rather than in the system under test (the **SUT**).
- **bench artefact**: cost that exists only because of the benchmark.

## Ground rules
- **Isolation:** all bench code, manifests, results and reports live in one bench directory. Project repos stay
  read-only. Changes to the SUT go through config overrides, or patched copies built inside the bench directory.
- **Reset:** every run starts from a known baseline and resets to it in `finally`, so a crash leaves the
  environment stock. Leave any shared stack the user runs exactly as found.
- **Rows:** every run appends one JSON row (tag, note, level, resources, results) to a `rows.jsonl`. Reports are
  built from rows, never from memory or terminal scrollback.
- **Long runs:** run them as an unattended chain that writes a `progress.txt` line per case (START / PASS / FAIL /
  ERROR). Watch them with a monitor on that file. Treat a running script as frozen: edit a copy for the next run.

## Steps

### 1. Frame the question
- Write down the decision the numbers feed (replace X? size Y? take on 10× more customers?) and the audience (engineers, PM, architects).
- Derive **pass criteria** before any run, for example: p99 ≤ 1 s, failed ≤ 0.1%, sent ≥ 98% of target, and ≥ 98%
  of connections held for long-lived connections.

**Done when:** each comparison has a written question, the sides being compared, and pass/fail thresholds.

### 2. Model 1× from production
- Build the traffic **mix** from real data: request types and their shares, payload sizes, the number of clients or
  connections, and the per-client rate.
- Model each dependency the SUT calls (database, downstream API) as a stub with **realistic latency**: lognormal,
  with median and sigma taken from production. Blocking designs only fail when the dependency is slow; a stub that
  answers in 1 ms hides the most important difference.

**Done when:** 1× is defined as "N requests/s across M clients with this mix", and each stub's latency distribution
is written down with its source.

### 3. Build the rig and calibrate it
Read [RIG.md](RIG.md) before building or debugging the load generator.
- **Equal footing:** both sides get the same node, the same stubs, the same mix, the same warmup, and resources
  declared per run.
  - Compare legacy in its **stock** settings (as in production) and in its **best tuning found**, so "new beats
    legacy" can't be dismissed as "legacy was badly configured".
- **Calibrate at 1×:** per-pod CPU and memory roughly match production's proportions, the load generator sits well below its own limits, and every run produces a row.

**Done when:** a 1× run on each side passes, its row is complete, and a rerun lands within ±20% CPU.

### 4. Climb the ladder
- **Levels:** run each side up a ladder of load levels (e.g. 1×, 2.7×, 5.4×, 10×, 15×, 20×) at fixed resources. Each run gets a warmup (≥ 60 s; the JIT and pools settle), then a measured window (≥ 150 s).
- **Each row records:**
  - frames/s achieved vs target;
  - p50/p95/p99 per request type;
  - failed %;
  - per-pod CPU (cores) and working set;
  - connections, reconnects;
  - load-generator CPU.
- **Find the knee** for each side. When a side collapses, capture *why* (thread dumps, a profile, logs) while it is
  collapsing; that mechanism is the headline finding.
- **Variants that sharpen the story:**
  - **burst:** 10× for 30 s on top of a base level;
  - **minimum resources:** shrink CPU and memory until a fixed challenge level fails;
  - **connection scaling:** clients ×N at today's per-client rate.

**Done when:** every side has a passing level and a failing level (or a stated rig limit), with a row for each and a
named collapse mechanism.

### 5. Test resilience
- Inject dependency failures at a mid ladder level, each lasting ~60 s:
  - **errors:** fast 5xx responses;
  - **hang:** no reply until the client times out;
  - **slow:** a high latency median.
- Measure:
  - failed requests;
  - time to recover (back to baseline p99);
  - reconnects;
  - collateral damage, i.e. failures in requests that don't need the broken dependency.

**Done when:** each failure mode has a row per side with failures, recovery seconds and collateral damage.

### 6. Attribute the difference
Read [ATTRIBUTION.md](ATTRIBUTION.md) and use `scripts/attribute.py`.
- Profile every SUT process on both sides at two ladder levels with the same load.
- Bucket CPU samples by stack, convert shares to cores, and map the buckets to the optimizations being credited.
- Keep the two kinds of gain apart:
  - **CPU gain:** less work per request, which attribution shows;
  - **capacity gain:** no blocking, which comes from the ladder and the collapse mechanism, often with almost no CPU signature.

**Done when:** unclassified CPU is under 10% of each profile, and each optimization has legacy cores, new cores, and a share of the total saving at both levels.

### 7. Report
Read [REPORTING.md](REPORTING.md).

**Done when:** a report exists in the bench `results/` folder that answers the step-1 question with tables taken from rows. Its caveats name every rig limit and bench artefact, and the environment has been reset to stock and checked.
