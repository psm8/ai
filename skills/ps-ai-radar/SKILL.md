---
name: ps-ai-radar
description: Personal AI-tooling radar — what's rising or fading in the last 3 months, sorted against what the user already runs.
disable-model-invocation: true
argument-hint: Optional focus angles, or items a previous round already covered
---

# AI radar

The goal is a **radar**: concrete, recent, applicable items, each placed in one of four quadrants relative to what the user runs today. Every item is a named repo, tool, feature or config knob with dated trend evidence and an action that takes under an hour. Generic AI best practice has no place on it.

Leading words:

- **window**: the last 3 months; momentum from the last 30 days ranks above older momentum.
- **vetted**: a repo with ≥1k stars and ≥3 contributors, or a first-party vendor source (Anthropic, OpenAI, JetBrains, a spec body, a paper).
- **gap**: an angle that produced no verified claim. A gap is "not researched", never "nothing changed".

## 1. Inventory

Run `python -I "$HOME/.claude/skills/ps-ai-radar/inventory.py"` (`python3` where `python` is Python 2). Set `RADAR_REPOS` to the folder holding the git repos; without it the repo section is skipped. Then read the user's memory for their stack.

Derive the **current stack** from the most recently committed repos and from memory. Old repos describe the legacy stack, not current work (a radar once wrote off modern tooling as "blocked" because old repos pin an old runtime).

Done when you can list: the main harness and models, hooks, MCP servers, the top skills by use, the installed-but-unused agents, and the current language/runtime versions.

## 2. Research

Run the `deep-research` workflow (if it is unavailable, run the research with parallel subagents). Its args carry:

- the date, the window, and the 30-day priority;
- the user profile from step 1;
- the four quadrants: (1) not using + gaining → try, with a setup command; (2) not using + losing or hype → skip; (3) using + outdated → replace, naming the successor; (4) using + gaining → keep, with the new knobs to turn;
- the items earlier rounds already covered, so this round adds only what's new about them;
- angles beyond the big three vendors: indie/minimal harnesses (e.g. Pi), agent multiplexers (e.g. herdr), skill repos and skill benchmarks, minimal context files, Claude Code features rising or fading, deterministic verification (mutation testing, ArchUnit, hooks as gates), token/context tricks, open-weight models and proxies;
- the vetted rule: unvetted repos are excluded from quadrant 1.

## 3. Filter

Before writing anything, check every result:

- **Vetted**: open each quadrant-1 repo's star and contributor counts (`gh api repos/OWNER/NAME --jq .stargazers_count` and `gh api 'repos/OWNER/NAME/contributors?per_page=5' --jq length`). An unvetted repo leaves the radar; at most it gets one line in the extras, with no install command. Installing it is a supply-chain risk, worse under bypassPermissions or broad allow rules.
- **Already done**: check installed versions (`claude --version` and the relevant tool's `--version`) and the user's config before telling them to update or switch something on.
- **Applies**: test each item against the user's actual mode and stack (e.g. permission-mode changes only matter in the mode the user runs; runtime-specific tools against the current runtime version, not a legacy one).

Done when every quadrant-1 item is vetted and every action is still needed on this machine.

## 4. Report

Write a table per quadrant (item, dated evidence, action), ranked by recency of momentum within each quadrant. After the divider, list the gaps, the refuted claims, and the path to the workflow output file. Offer a narrower follow-up pass on the gaps as the closing question.
