---
name: ps-disk-cleanup
description: Frees disk space by measuring, asking, then deleting one item at a time. Use when the disk is full or low, when free space keeps shrinking, or when WSL or Docker storage has grown too big.
---

# Disk cleanup

Every gigabyte you report needs a **receipt**: free space on the host drive read right before and right after the delete. Folder sizes, `docker system df` and `fstrim` output are estimates, and they regularly promise several times what comes back.

## Steps

1. **Baseline.** Read free space on the host drive. Search memory and any earlier cleanup scripts for **keeps**, things the user chose to keep. Done when you have the free-space figure and the list of keeps.
2. **Scan.** Run `python scripts/scan.py <root>` on the home folder, then on each code folder. It is read-only, stops after about a minute, and lists the biggest folders, the biggest files, what was written in the last 24 hours, and the areas it didn't reach. For full figures, run it in the background with `--seconds 600`. When Docker, WSL or minikube is present, also follow [CONTAINERS.md](CONTAINERS.md). Done when the large folders are named, or listed as not measured.
3. **Look for a leak.** When free space is falling, find what is writing before deleting anything; a leak eats whatever you free. Compare the last-24-hours list with free space read twice, a minute apart. Rewritten files also show up as recent, so call a cause proven only when its growth matches the drop. Done when the leak is named, or you have said it isn't found.
4. **Check who uses each candidate.** Look at running processes and their command lines, container mounts, other agent sessions, and git state for anything inside a repo. Done when every candidate has an owner or "none found".
5. **Propose.** Give a numbered table: item, measured GB, what it costs to get back, who uses it, last used. Put anything that can't be recreated in its own group. The user picks by number. Done when the user has picked.
6. **Delete one item at a time**, looking inside it first. Name exact paths or container names. When the contents differ from what the user approved, stop and ask. Done when each item has its receipt.
7. **Close the leak and record.** Propose the setting that stops the regrowth, such as a log cap, a lower memory flag or a retention period. Save each new keep to memory with the user's reason. Done when free space is re-read and reported.

## What usually pays

Best first. Sizes vary by machine, so the scan decides.

1. Orphaned data folders from a broken or migrated tool, such as a renamed Docker data directory. Rare, and often the largest single win.
2. Build output (`target`, `build`, `node_modules`, `.venv`) in repos with no commits for 60 days. Costs one rebuild.
3. Container logs, stopped containers and unused images.
4. Package caches and temp files older than 30 days. For Maven, run `python scripts/clean_m2.py`, then again with `--delete` once the user agrees; its limits are in `clean_m2.toml`.
5. Session history of tools the user has stopped using. This is permanent, so ask.
6. Crash dumps, old installers and IDE logs.
7. Merged git worktrees, with `git worktree remove` and no `--force`, so uncommitted work blocks the delete.

A reboot can shrink the page file, but the space tends to fill again the same day. Report it as temporary.

## Keeps

Count these as fixed size and look elsewhere:

- the hibernation file and hibernation settings
- IDE indexes; IDE logs are fair game when the IDE is closed
- database volumes, mail stores, and models or packages that are hard to download again
- anything in a quarantine folder, until its owner agrees

## Traps

- **Hard links** (uv, pnpm): the folder size counts files that other folders share. Expect a fraction of it back.
- **Sparse and compressed files** (VM disks): the listed length is not the space used. `scan.py` prints both.
- **Last-used dates:** on Windows, `du` and `ls -l` in Git Bash open every file and reset its last-access date. Measure with `scan.py`, so date-based cleanup still works afterwards.
- **Locked caches:** `uv cache prune` waits on a lock while any tool runs from that cache. Delete the unused entries by hand, or close the tools first.
- **"Snapshot" files of a running emulator or VM** can be its live memory. Read the launch flags before calling one stale.
- **Old cleanup scripts** go stale. Re-measure what each line would free, and check that its paths are still unused, before running it again.
- **A nearly full disk breaks things quietly:** VMs go read-only and apps fail to save. Free a few GB of plain caches before starting anything heavy.
