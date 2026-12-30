#!/usr/bin/env python3
"""Read-only disk scan: biggest folders, biggest files, recent writes. Standard library only.

python scan.py [root ...] [--min-gb 1] [--hours 24] [--seconds 55]
"""
import argparse, collections, concurrent.futures as cf, ctypes, os, shutil, sys, time

WIN = os.name == "nt"
GB = 1024 ** 3
LINK_TAGS = {0xA0000003, 0xA000000C}  # junction, symlink
ONLINE_ONLY = 0x1000 | 0x400000       # cloud placeholders take no local space
BIG = 100 * 1024 ** 2

if WIN:
    _size = ctypes.WinDLL("kernel32", use_last_error=True).GetCompressedFileSizeW
    _size.argtypes = [ctypes.c_wchar_p, ctypes.POINTER(ctypes.c_ulong)]
    _size.restype = ctypes.c_ulong


def allocated(path, st):
    """Bytes really used on disk. On Windows only big files are looked up, to stay fast."""
    if not WIN:
        return st.st_blocks * 512
    if st.st_file_attributes & ONLINE_ONLY:
        return 0
    if st.st_size < BIG:
        return st.st_size
    high = ctypes.c_ulong(0)
    ctypes.set_last_error(0)
    low = _size(path, ctypes.byref(high))
    if low == 0xFFFFFFFF and ctypes.get_last_error():
        return st.st_size
    return (high.value << 32) + low


def list_folder(folder, dev, since):
    """Return (subfolders, bytes, recent bytes, files over 1 GB, unreadable) for one folder."""
    subs, total, new, big, bad = [], 0, 0, [], 0
    try:
        with os.scandir(folder) as entries:
            for e in entries:
                try:
                    st = e.stat(follow_symlinks=False)
                    if e.is_symlink() or getattr(st, "st_reparse_tag", 0) in LINK_TAGS:
                        continue
                    if e.is_dir(follow_symlinks=False):
                        if WIN or st.st_dev == dev:
                            subs.append(e.path)
                        continue
                    used = allocated(e.path, st)
                    if not WIN and st.st_nlink > 1:
                        used //= st.st_nlink  # share a hard-linked file between its names
                    total += used
                    if max(st.st_mtime, st.st_ctime if WIN else 0) > since:
                        new += used
                    if st.st_size >= GB:
                        big.append((used, st.st_size, e.path))
                except OSError:
                    bad += 1
    except OSError:
        bad += 1
    return subs, total, new, big, bad


def walk(stack, dev, seconds, since):
    """Walk the folders on the stack for a short slice. Unvisited folders come back first."""
    own, recent, big, unreadable = {}, {}, [], 0
    end = time.monotonic() + seconds
    while stack and time.monotonic() < end:
        folder = stack.pop()
        subs, total, new, b, bad = list_folder(folder, dev, since)
        stack += subs
        own[folder] = total
        if new:
            recent[folder] = new
        big += b
        unreadable += bad
    return stack, own, recent, big, unreadable


def roll_up(own, root):
    """Add each folder's bytes to all its parents up to root."""
    out = collections.Counter()
    for folder, size in own.items():
        while size:
            out[folder] += size
            if folder == root:
                break
            parent = os.path.dirname(folder)
            if parent == folder:
                break
            folder = parent
    return out


def show(totals, minimum, limit, unfinished=frozenset()):
    """List folders over the minimum, skipping a parent when one child holds most of it."""
    best_child = collections.Counter()
    for folder, size in totals.items():
        parent = os.path.dirname(folder)
        best_child[parent] = max(best_child[parent], size)
    rows = [(s, f) for f, s in totals.items() if s >= minimum and best_child[f] < 0.8 * s]
    rows.sort(reverse=True)
    for size, folder in rows[:limit]:
        print(f"{'>=' if folder in unfinished else '  '}{size / GB:7.2f}  {folder}")
    if len(rows) > limit:
        print(f"   ... {len(rows) - limit} more")
    if not rows:
        print("   none")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("roots", nargs="*", default=[os.path.expanduser("~")])
    ap.add_argument("--min-gb", type=float, default=1)
    ap.add_argument("--hours", type=float, default=24)
    ap.add_argument("--seconds", type=float, default=55)
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    roots = []
    for r in sorted({os.path.abspath(r) for r in a.roots}, key=len):
        if not os.path.isdir(r):
            sys.exit(f"not a folder: {r}")
        if not any(r.startswith(p.rstrip(os.sep) + os.sep) for p in roots):
            roots.append(r)
    deadline, since = time.time() + a.seconds, time.time() - a.hours * 3600
    for r in roots:
        d = shutil.disk_usage(r)
        print(f"{r}: {d.free / GB:.2f} GB free of {d.total / GB:.0f}")

    totals, fresh, big, unreadable = collections.Counter(), collections.Counter(), [], 0
    # Open folders level by level until there are enough subtrees to share between processes.
    queue = collections.deque((r, r, os.stat(r).st_dev) for r in roots)
    while queue and len(queue) < 300:
        folder, root, dev = queue.popleft()
        subs, total, new, b, bad = list_folder(folder, dev, since)
        queue.extend((s, root, dev) for s in subs)
        totals.update(roll_up({folder: total}, root))
        fresh.update(roll_up({folder: new}, root))
        big += b
        unreadable += bad
    # Time slices keep one huge repo from starving the rest. Unfinished work rejoins the queue.
    workers = min(8, os.cpu_count() or 1)
    todo = collections.deque(([f], root, dev) for f, root, dev in queue)
    jobs = {}
    with cf.ProcessPoolExecutor(workers) as pool:
        while todo or jobs:
            while todo and len(jobs) < workers * 2 and time.time() < deadline:
                stack, root, dev = todo.popleft()
                jobs[pool.submit(walk, stack, dev, 0.5, since)] = (root, dev)
            if not jobs:
                break
            for job in cf.wait(jobs, return_when=cf.FIRST_COMPLETED).done:
                root, dev = jobs.pop(job)
                left, own, recent, b, bad = job.result()
                totals.update(roll_up(own, root))
                fresh.update(roll_up(recent, root))
                big += b
                unreadable += bad
                half = len(left) // 2
                todo.extend((part, root, dev) for part in (left[:half], left[half:]) if part)
    partial = [f for stack, _, _ in todo for f in stack]
    unfinished = set()  # every folder that still has something unvisited below it
    for f in partial:
        while f not in unfinished:
            unfinished.add(f)
            f = os.path.dirname(f)

    print(f"\nBiggest folders (GB on disk, >= {a.min_gb:g})")
    show(totals, a.min_gb * GB, 40, unfinished)
    print("\nBiggest files (GB on disk / listed length)")
    for used, length, path in sorted(big, reverse=True)[:15]:
        print(f"  {used / GB:7.2f} /{length / GB:7.2f}  {path}")
    print(f"\nWritten in the last {a.hours:g} h (GB, new or rewritten)")
    show(fresh, 0.2 * GB, 20, unfinished)
    if partial:
        print(f"\nTime ran out, so >= marks a minimum. Folders not visited yet, by area:")
        areas = collections.Counter()
        for p in partial:
            root = next(r for r in roots if p == r or p.startswith(r.rstrip(os.sep) + os.sep))
            areas[os.path.join(root, *os.path.relpath(p, root).split(os.sep)[:3])] += 1
        for area, n in areas.most_common(12):
            print(f"  {n:6}  {area}")
        if len(areas) > 12:
            print(f"   ... {len(areas) - 12} more areas")
    if unreadable:
        print(f"\n{unreadable} entries could not be read")


if __name__ == "__main__":
    main()
