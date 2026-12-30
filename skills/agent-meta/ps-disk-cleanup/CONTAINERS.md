# Docker, WSL and minikube

## Measure

- `docker system df -v` for images, containers, volumes and build cache. "Reclaimable" is an upper bound.
- `docker ps -a --size`: stopped containers can hold gigabytes in their writable layer.
- Container logs, which `docker system df` leaves out. As root on the Docker host:
  `find /var/lib/docker/containers -name '*-json.log' -size +100M -exec ls -lh {} +`
- minikube and kind nodes run their own engine, which outer prunes never reach: `docker exec <node> docker system df`.
- minikube image builds can leave `build.*.tar` files in the node's `/var/lib/minikube/images`. `docker system df` leaves these out too.
- Size an image by its unique size in `docker system df -v`. Tags that share layers each list the full size, and deleting one frees only the unique part.
- WSL system logs: `journalctl --disk-usage`.

## Delete

- **Stopped container:** check its mounts and what its writable layer holds, then `docker rm <name>`. Named and anonymous volumes stay behind.
- **Log:** `truncate -s 0 <log>` empties it with no restart. Cap it in compose, which recreates the container:

  ```yaml
  logging:
    driver: json-file
    options: { max-size: "50m", max-file: "3" }
  ```

  When one service is noisy, lower its log level too. Confirm its stored data with the same query before and after.
- **Images:** `docker image prune` takes only untagged ones. `-a` also takes locally built images that no registry has, so list them and ask.
- **Images in a cluster node:** Docker counts the images of scaled-to-zero apps as reclaimable. Take the images named by every deployment, stateful set, daemon set, job and cron job, in all namespaces, and offer only what is left over.
- **Images with no registry digest** (`docker image inspect -f '{{.RepoDigests}}'` prints `[]`) were built locally or loaded from a file. Find the build recipe before offering one; without it, the image can't be recreated.
- **System logs:** `journalctl --vacuum-time=7d` keeps the last week.
- **Volumes:** treat as data. Ask for each one by name.

Stopping a container frees memory and CPU, not disk. One with `restart: always` comes back when the engine restarts.

## Getting the space back to Windows

WSL keeps everything in one `ext4.vhdx`.

- **Real size:** `compact.exe <path to ext4.vhdx>` with no flags only reports. "Stored in" is the space used; the file length is not.
- **Sparse disk with `discard`** (see `mount | grep ' / '`): deletes inside WSL return space to Windows on their own, sometimes only in part. Take the receipt on the Windows drive. `diskpart` refuses to compact a sparse disk.
- **Ordinary disk:** the file only grows. After deleting inside, run `wsl --shutdown`, then `compact vdisk` in `diskpart` as admin. This stops every distro and container, so ask first.

## When Windows ran out of space

The virtual disk can't grow, so ext4 fails or goes read-only while `docker ps` may still say "Up". Free space on Windows first, then run `wsl --shutdown` and start again. Check with `mount | grep ' / '` that `/` is `rw`.
