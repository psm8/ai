"""Print what the user actually runs: Claude Code config, MCP, skills, CLIs, recent repos, 90-day session usage."""
import collections, glob, json, os, shutil, subprocess, time

HOME = os.path.expanduser("~")
CLAUDE = os.path.join(HOME, ".claude")
REPOS = os.environ.get("RADAR_REPOS", "")
CUTOFF = time.time() - 90 * 86400


def section(title):
    print(f"\n== {title}")


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


section("settings.json (model, env keys, hooks, plugins, permissions)")
s = load_json(os.path.join(CLAUDE, "settings.json"))
print("model:", s.get("model"), "| effort:", s.get("effortLevel"))
print("permissions.defaultMode:", s.get("permissions", {}).get("defaultMode"))
print("env keys:", sorted(s.get("env", {})))
for event, groups in s.get("hooks", {}).items():
    for g in groups:
        for h in g.get("hooks", []):
            print(f"hook {event}: {h.get('command', '')[:110]}")
print("enabledPlugins:", list(s.get("enabledPlugins", {})))

section("MCP servers")
cj = load_json(os.path.join(HOME, ".claude.json"))
print("global:", list(cj.get("mcpServers", {})))
print("project:", sorted({k for p in cj.get("projects", {}).values() for k in p.get("mcpServers", {})}))

section("skills / agents")
print("skills:", sorted(os.listdir(os.path.join(CLAUDE, "skills"))) if os.path.isdir(os.path.join(CLAUDE, "skills")) else [])
print("agents:", os.listdir(os.path.join(CLAUDE, "agents")) if os.path.isdir(os.path.join(CLAUDE, "agents")) else [])

section("CLIs on PATH")
# Common agent/dev CLIs; extend for your setup. Only ones on PATH are printed.
cands = ["claude", "codex", "opencode", "copilot", "droid", "gemini", "agy", "pi", "aider", "cursor", "junie",
         "openspec", "specify", "herdr", "gitnexus", "code-review-graph", "graphify", "swarm", "ollama", "llm",
         "uv", "just", "node", "bun", "python", "java", "mvn", "gradle", "docker", "kubectl", "helm", "gh", "glab"]
print(" ".join(c for c in cands if shutil.which(c)))
for c, args in (("claude", ["--version"]), ("openspec", ["--version"]), ("codex", ["--version"]), ("java", ["-version"])):
    if shutil.which(c):
        r = subprocess.run([shutil.which(c), *args], capture_output=True, text=True, timeout=30)
        print(f"{c}: {(r.stdout or r.stderr).strip().splitlines()[0] if (r.stdout or r.stderr) else '?'}")
jdks = os.path.join(HOME, ".jdks")
print("~/.jdks:", os.listdir(jdks) if os.path.isdir(jdks) else [])
for d in [os.path.join(HOME, ".local", "bin")] + ([os.path.join(os.environ["APPDATA"], "npm")] if os.environ.get("APPDATA") else []):
    if os.path.isdir(d):
        print(f"{d}:", sorted({os.path.splitext(f)[0] for f in os.listdir(d)}))
print("home dotdirs:", sorted(f for f in os.listdir(HOME) if f.startswith(".") and os.path.isdir(os.path.join(HOME, f))))

section("repos by last commit (current stack = the recent ones)")
rows = []
if not (REPOS and os.path.isdir(REPOS)):
    print("set RADAR_REPOS to the folder holding your git repos to scan them")
for d in (glob.glob(os.path.join(REPOS, "*")) + glob.glob(os.path.join(REPOS, "*", "*"))) if REPOS else []:
    if os.path.isdir(os.path.join(d, ".git")):
        r = subprocess.run(["git", "-C", d, "log", "-1", "--format=%cs"], capture_output=True, text=True)
        rows.append((r.stdout.strip(), os.path.relpath(d, REPOS)))
for date, name in sorted(rows, reverse=True)[:15]:
    print(date, name)

section("session usage, last 90 days")
tools, skills, models = collections.Counter(), collections.Counter(), collections.Counter()
sessions = 0
for f in glob.glob(os.path.join(CLAUDE, "projects", "*", "*.jsonl")):
    if os.path.getmtime(f) < CUTOFF:
        continue
    sessions += 1
    with open(f, encoding="utf-8", errors="ignore") as fh:
        for line in fh:
            try:
                m = json.loads(line).get("message") or {}
            except ValueError:
                continue
            if not isinstance(m, dict):
                continue
            if m.get("model"):
                models[m["model"]] += 1
            for b in m.get("content") or []:
                if isinstance(b, dict) and b.get("type") == "tool_use":
                    tools[b.get("name")] += 1
                    if b.get("name") == "Skill":
                        skills[(b.get("input") or {}).get("skill")] += 1
print("sessions:", sessions)
print("models:", models.most_common(8))
print("tools:", tools.most_common(30))
print("skills:", skills.most_common(25))
