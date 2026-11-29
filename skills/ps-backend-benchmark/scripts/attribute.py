"""Bucket an async-profiler collapsed-stack file into CPU areas.

  python -I attribute.py rules.json profile.collapsed [--cores 1.25] [--show-other 15] [--json out.json]

rules.json: {"anywhere": [[name, [substr, ...]], ...], "leaf": [[name, [substr, ...]], ...]}
  anywhere rules: first rule with a key in ANY frame wins (code paths that own everything beneath them)
  leaf rules: frames scanned leaf-first; for each frame the first matching rule wins
"""
import argparse
import json
from collections import Counter
from pathlib import Path

OTHER = "other (unclassified)"


def load_rules(path):
    r = json.loads(Path(path).read_text(encoding="utf-8"))
    return r.get("anywhere", []), r.get("leaf", [])


def bucket(frames, anywhere, leaf):
    for name, keys in anywhere:
        if any(k in fr for fr in frames for k in keys):
            return name
    for fr in reversed(frames):
        for name, keys in leaf:
            if any(k in fr for k in keys):
                return name
    return OTHER


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("rules")
    ap.add_argument("collapsed")
    ap.add_argument("--cores", type=float, help="measured cores of this process in the profiled window")
    ap.add_argument("--show-other", type=int, default=0, help="list top N unclassified leaf frames")
    ap.add_argument("--json", help="write shares/cores to this file")
    a = ap.parse_args()
    anywhere, leaf = load_rules(a.rules)

    counts, other_leaves, total = Counter(), Counter(), 0
    for line in Path(a.collapsed).read_text(encoding="utf-8", errors="replace").splitlines():
        stack, _, n = line.rpartition(" ")
        if not n.isdigit():
            continue
        n = int(n)
        total += n
        frames = stack.replace("/", ".").split(";")
        b = bucket(frames, anywhere, leaf)
        counts[b] += n
        if b == OTHER and a.show_other:
            other_leaves[" < ".join(frames[-1:-4:-1])[:160]] += n

    total = total or 1
    result = {}
    print(f"{total} samples" + (f", {a.cores} cores" if a.cores else ""))
    for name, n in counts.most_common():
        share = n / total
        cores = share * a.cores if a.cores else None
        result[name] = {"share_pct": round(share * 100, 1), "cores": round(cores, 3) if cores is not None else None}
        print(f"  {name:45s} {share * 100:5.1f}%" + (f"  {cores:6.3f} cores" if cores is not None else ""))
    if a.show_other:
        print(f"-- top unclassified leaf frames ({counts[OTHER] * 100 / total:.1f}% unclassified)")
        for fr, n in other_leaves.most_common(a.show_other):
            print(f"  {n * 100 / total:4.1f}% {fr}")
    if a.json:
        Path(a.json).write_text(json.dumps({"samples": total, "cores": a.cores, "buckets": result}, indent=1))


if __name__ == "__main__":
    main()
