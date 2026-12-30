"""Delete unused library versions from the local Maven repository.

    python clean_m2.py [--delete] [--repo PATH] [--config FILE]

Without --delete it only reports. The rules' settings are in clean_m2.toml. Python 3.11+.
Always kept: folders in use right now (Windows), and the newest patch of anything
built on this machine, because it can't be downloaded again.
"""
import argparse, collections, fnmatch, os, re, shutil, sys, tempfile, time, tomllib
from pathlib import Path

DAY = 86400


def order(version):
    """Sort key: numbers first, then pre-releases before releases."""
    head = re.match(r"[\d.]*", version).group()
    tail = version[len(head):]
    numbers = [int(n) for n in re.findall(r"\d+", head)]
    while numbers and numbers[-1] == 0:
        numbers.pop()
    stages = r"alpha|\bea\b|preview", "beta", r"\bm[.-]?\d", r"\b(rc|cr)", "snapshot"
    stage = next((i for i, s in enumerate(stages) if re.search(s, tail, re.I)), len(stages))
    return numbers, stage, [int(n) for n in re.findall(r"\d+", tail)]


def minor(version):
    match = re.match(r"\d+\.\d+", version)
    return match.group() if match else version


def last_used(folder, artifact):
    """Latest read or download. Looks at file dates only: opening a file would reset them."""
    dates = [max(s.st_atime, s.st_mtime) for s in
             (e.stat() for e in os.scandir(folder) if e.name.startswith(artifact + "-"))]
    return max(dates, default=0)


def built_here(folder):
    try:
        return any(l.strip().endswith(">=") for l in open(folder / "_remote.repositories", errors="replace"))
    except FileNotFoundError:
        return True


def versions(repo):
    for root, _, files in os.walk(repo):
        folder = Path(root)
        artifact = folder.parent.name
        if any(f.startswith(artifact + "-") and f.endswith((".pom", ".jar")) for f in files):
            group = ".".join(folder.parent.parent.relative_to(repo).parts)
            size = sum(os.path.getsize(folder / f) for f in files)
            yield group, artifact, folder, last_used(folder, artifact), size


def reads_are_recorded(repo):
    handle, name = tempfile.mkstemp(dir=repo)
    os.write(handle, b"x")
    os.close(handle)
    try:
        os.utime(name, (time.time() - 90 * DAY,) * 2)
        Path(name).read_bytes()
        return time.time() - os.stat(name).st_atime < DAY
    finally:
        os.remove(name)


def pick(found, config, now):
    lines = collections.defaultdict(list)
    for item in found:
        lines[item[0], item[1], minor(item[2].name)].append(item)
    for (group, _, _), items in lines.items():
        match = lambda patterns: any(fnmatch.fnmatch(group, p) for p in patterns)
        if (config["only"] and not match(config["only"])) or match(config["skip"]):
            continue
        newest = max(order(i[2].name) for i in items)
        for item in items:
            is_newest = order(item[2].name) == newest
            days = config["unused_days_newest" if is_newest else "unused_days"]
            if now - item[3] > days * DAY and not (is_newest and built_here(item[2])):
                yield item


def delete(folder, artifact, seen):
    """Rename first: Windows refuses that while a file is open, so nothing is half deleted."""
    if last_used(folder, artifact) > seen:
        return False
    doomed = folder.with_name(folder.name + ".deleting")
    try:
        folder.rename(doomed)
    except OSError:
        return False
    shutil.rmtree(doomed, ignore_errors=True)
    return not doomed.exists()


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--delete", action="store_true")
    args.add_argument("--repo", type=Path, default=Path.home() / ".m2" / "repository")
    args.add_argument("--config", type=Path, default=Path(__file__).with_name("clean_m2.toml"))
    args = args.parse_args()
    if not args.repo.is_dir():
        sys.exit(f"No Maven repository at {args.repo}")
    if not reads_are_recorded(args.repo):
        sys.exit("This disk doesn't record when files are read, so unused versions can't be told apart.")

    config = tomllib.loads(args.config.read_text(encoding="utf-8"))
    found = list(versions(args.repo))
    doomed = sorted(pick(found, config, time.time()), key=lambda i: -i[4])
    for _, artifact, folder, used, size in doomed[:None if args.delete else 20]:
        print(f"{size / 2**20:8.1f} MB  last used {time.strftime('%Y-%m-%d', time.localtime(used))}  {folder.relative_to(args.repo)}")
    print(f"{len(doomed)} of {len(found)} versions unused, "
          f"{sum(i[4] for i in doomed) / 2**30:.2f} of {sum(i[4] for i in found) / 2**30:.2f} GB")
    if found:
        hour, count = collections.Counter(int(i[3] // 3600) for i in found).most_common(1)[0]
        if count > len(found) / 2:
            print(f"Warning: most versions were last read around {time.strftime('%Y-%m-%d %H:%M', time.localtime(hour * 3600))}. "
                  "Some tool read the whole repository, so real use is only known from then on.")
    if args.delete:
        before = shutil.disk_usage(args.repo).free
        kept = [i[2] for i in doomed if not delete(i[2], i[1], i[3])]
        print(f"Deleted {len(doomed) - len(kept)}, skipped {len(kept)} in use. "
              f"Free space {before / 2**30:.2f} -> {shutil.disk_usage(args.repo).free / 2**30:.2f} GB")


if __name__ == "__main__":
    main()
