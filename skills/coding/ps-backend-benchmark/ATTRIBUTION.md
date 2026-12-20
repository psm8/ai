# CPU attribution: where the difference goes

## Capture
- **Profiler:** async-profiler in **itimer** mode, so it works in containers without perf events and catches every thread, including GC and the JIT.
  - Command: `asprof -e itimer -i 5ms -d 120 -o collapsed -f /tmp/p.txt <java pid>`.
  - Copy the release tarball into the pod with `kubectl exec -i <pod> -- tar xzf - -C /tmp/ap`.
  - Find the Java pid by scanning `/proc/*/comm` for `java` (it isn't always pid 1).
- **Coverage:** profile **every process** that does the work (for example, a front door plus an app server) at the same moment, while the ladder level is in its measured window.
- **Levels:** profile at **two levels** (e.g. 2.7× and 5.4×). Costs that grow faster than the load, like per-request threads or lock contention, show up as shares that rise between the two levels.

## Bucket
- Run `python -I scripts/attribute.py <rules.json> <file.collapsed> --cores <measured cores>`.
- **Rules file:**
  - **anywhere** rules match a frame anywhere in the stack. Use them for a code path that owns everything beneath it (a masking routine, an auth filter).
  - **leaf** rules match from the leaf up; the first matching frame wins. Use them for libraries (GC, JIT, XML, logging, I/O, HTTP client, database driver, framework).
  - `scripts/rules-jvm-starter.json` is a starting point; add the app's own packages and libraries.
- **Frame names:** collapsed output separates package parts with `/`. The script converts them to `.` before matching.
- **Refine until unclassified < 10%:**
  1. List the top unclassified leaf frames with `--show-other`.
  2. Add rules for what they reveal.
  3. Rerun.

  Typical finds:
  - thread stack guard pages (`stack_guard_pages`), which are thread creation;
  - `Unsafe.park` / `pthread_cond_signal`, which is threads handing off work to each other.
- **Scope:** keep thread creation rules narrow (`Thread.start0`, `JVM_StartThread`, `pthread_create`, `JavaThread::exit`, …). A broad rule like `Thread.run` swallows every thread's root.

## Convert and compare
- **Cores per bucket** = bucket share × measured cores of that process, with cores taken from the metrics row for the same window.
- **Group buckets into the optimizations being credited** (for example: "removed second process" = the whole second process; "regex on every request" = its anywhere bucket plus the thread churn it causes).
- **Saving per optimization** = legacy cores − new cores, shown as a share of the total saving, at both levels.
- **Bench artefacts** (an authenticated metrics scrape, for example): exclude them from the totals and say so.
- **Ranges:** report a range or both levels when the two levels disagree. GC and the JIT are noisy over 2-minute windows; ±20% per bucket is normal.

## Interpret
- **Capacity gains have little CPU signature.** A non-blocking network layer may cost the same CPU as a blocking one and still be the reason one side survives 10× and the other collapses. Credit capacity from the ladder, CPU from attribution.
- **Easy gains:** after the comparison, read the new side's top buckets for remaining easy gains:
  - bit-by-bit algorithms ported 1:1;
  - factories or parsers created per request;
  - synchronous console logging;
  - per-task platform threads.
