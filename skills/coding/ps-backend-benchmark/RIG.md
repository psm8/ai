# Rig: load generator, node, and telling rig limits from SUT limits

## Load generator
- **Load generator CPU:** record it in every row. Above ~70% of the load generator's limit, the result measures the generator, not the SUT.
- **Connected clients only:** a generator that sends to random *connected* clients puts all the load on the few connected so far while connections ramp up. They time out, reconnect, and spiral. To avoid it:
  - ramp connections at a minimal load level;
  - wait until ≥ 95% are connected;
  - then set the real level.
- **Ephemeral ports:** about 28k outbound connections per source IP. Spread large connection counts over several generator pods, and size each pod's CPU and memory for its share.
- **Timeouts:** wait for connections with a timeout proportional to `clients / (connect_rate × generators)`, not a constant.
- **Per-client rate:** keep it realistic. At low rates, random gaps between messages can exceed the SUT's idle timeout and cause reconnects that production never sees (or that production *would* see for quiet clients, which is then a finding).

## Node
- **Kernel limits:** check conntrack max and its current count, `somaxconn`, the file-handle limit, and listen overflows/drops (`nstat`, `/proc/net/netstat`).
- **A single node** has one network path. Very high connection counts (≈100k) can stall there while every process is idle.

## Rig limit vs SUT limit
Call it a **rig limit** only when all of these hold; then state it in the report and back the claim with the largest level that did pass:
- SUT CPU and memory are well below their limits;
- the SUT's listener shows no overflows or drops;
- the generator or node shows the constraint (ports, conntrack, generator CPU, a stalled connect rate).

## JVM specifics
- **`-XX:ActiveProcessorCount`** sizes the JVM's thread pools. With 2 or fewer, the common ForkJoinPool's parallelism drops below 2. `CompletableFuture`'s default async executor then starts a **new platform thread per task**, and so do some HTTP clients and Spring's `SimpleAsyncTaskExecutor`. Keep it the same on both sides, and match production.
- **JIT warmup:** a freshly restarted JVM spends 20–35% of its CPU in the JIT for minutes. Warm up before measuring, and treat profiles taken after a restart accordingly.

## Bench artefacts to look for
- **Authenticated metrics endpoints:** a scrape with a password check (BCrypt) on every request can cost 3–5% CPU. That cost only reaches production if production scrapes the same way.
- **Shared IDs:** many simulated clients using one ID (one store, one user) hide per-entity cache or lock costs.
- **Generator co-location:** a load generator on the same node takes CPU from the SUT; record both.
