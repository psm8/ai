# AI Infrastructure

Wrapper repository managing skills and utility scripts for AI-driven development.

## Contents

### `docs/`
Documentation files and installation guides.

### `.githooks/`
Git hooks for automation.

**Contents:**
- `pre-commit` — Auto-updates `docs/setup.md` when skills are added
- `update-setup-docs.ps1` — Script called by pre-commit hook

Configured via `git config core.hooksPath .githooks`.

### `claude-hooks/`
Claude Code hooks, installed by copying them to `~/.claude/hooks/`.

- **core-first** — A reply-shape reminder plus a Stop-hook judge that has replies put the answer first and the extras below a divider.

### `skills/`
Agent skills (Claude Code, GitHub Copilot, Factory Droid), grouped in `skills/<group>/<name>/`. Install one skill with `npx skills add psm8/ai --skill <name>`, or a whole group with `npx skills add https://github.com/psm8/ai/tree/main/skills/<group>`.

**Available skills:**

`coding/` — Coding: review, delivery, benchmarks and issues.
- **ps-anti-ai-slop-code-review** — Multi-skill backend code review (contribution critique, SOLID, anti-slop detection) of an MR or local diff for merge-readiness and AI-slop removal. Read-only; outputs a detailed report and a paste-ready sum-up.
- **ps-autoloop** — Works through the ready tickets of an OpenSpec change (or an issue filter) as stacked PRs, each gated by `code-review`, `ps-anti-ai-slop-code-review` and `ps-break-it`. User-invoked.
- **ps-backend-benchmark** — Benchmarks backend services under realistic load: 1× model, load ladder, resilience, CPU attribution and a report built from recorded rows.
- **ps-break-it** — Breaks finished code on purpose and feeds it wrong entries, has a fresh agent check the results, and tells the owner what to decide, what to read and what is proven.
- **ps-contribution-critique** — Advisory, local-only critique of finished implementations against repo conventions, minimal integration, simplification, and historic-language cleanup.
- **ps-contribution-package** — Packages an approved critique into local-only issue drafts and a first-time-maintainer PR description without creating remote artifacts.
- **ps-github-issue-lifecycle** — Manages a GitHub issue from triage to close using Issues, Projects V2, PR linkage, and safe close or reopen decisions.
- **ps-walkthrough** — Performs finished work as scenes on the packaged application, checks each result and films it with captions and voice: acceptance check and user video from one script.

`writing/` — Writing: messages, decisions and CVs.
- **ps-communicate-a-decision** — Writes a short decision message (ADR, team or business note, chat summary): the decision, the options with the reason each lost or won, and the consequences, cut to what the reader would miss.
- **ps-cv-tailor** — Tailors a final CV to one job offer with at most 5 keyword edits (rename, reorder, add to Skills); a checker rejects words found in neither the CV nor the offer.
- **ps-simple-short-analogy** — Answers a problem with one short everyday analogy instead of a detailed breakdown.
- **ps-writing-in-polish** — Writes comments and messages in the user's own voice (Polish/English mix), and checks texts the user wrote.

`learning/` — Learning: lessons and debates.
- **ps-create-interactive-lesson** — Creates one self-contained interactive HTML lesson on a programming topic for senior interview prep.
- **ps-expert-panel** — Top-5 debate on an open question: Claude's list, the user's list, then a blind Haiku/Sonnet/Opus panel scores the merged items. User-invoked.

`agent-meta/` — Agent meta: tooling radar, disk cleanup, memory, tilt and skill tuning.
- **ps-ai-radar** — Personal AI-tooling radar: what is rising or fading in the last 3 months, sorted into try / skip / replace / keep against what the user already runs. User-invoked.
- **ps-disk-cleanup** — Frees disk space by measuring, asking, then deleting one item at a time; includes a read-only disk scanner and a Maven repository cleaner.
- **ps-rage-driven-development** — Turns user tilt (rage, sarcasm, a correction repeated) into the fix for the failure behind it: a remedy table mined from real sessions, plus a `tilt-detect.js` UserPromptSubmit hook that flags loud tilt.
- **ps-tune-skill** — Tunes a skill on the user's real texts: train/test split, blind-ranked variants, the current skill kept unless one clearly wins. User-invoked.
- **ps-why** — Asks Hindsight memory why something in the current repo is the way it is, then checks every commit, merge and file claim in the answer against git. User-invoked.
### `scripts/`
Helper scripts for skill installation and session management.

**Available scripts:**
- `install-skills-glob.ps1` — PowerShell wrapper for installing skills with glob pattern matching
- `install-skills-glob.sh` — Bash wrapper for installing skills with glob pattern matching
- `install_resume_task.bat` — Creates Windows scheduled task for session resumption
- `resume_agent.ps1` — Gated resume flow for Copilot sessions with rate-limit handling, stall detection, and auto-recovery

See `scripts/README.md` for details.

## Setup

After cloning this repository, enable git hooks:

```powershell
git config --local include.path ../.gitconfig
```

This configures git to use `.githooks/` for all hooks in this repository.

## Usage

### Automatic skill documentation (recommended)

Once hooks are configured, they run automatically on every commit.

When you add new skills:
1. Add a new skill to `skills/` with SKILL.md frontmatter
2. Commit the change
3. Pre-commit hook auto-detects new skill
4. Hook updates `docs/setup.md` with install command: `npx skills add psm8/ai --skill name`
5. Commit includes updated docs/setup.md

### Manual skill documentation update

To update docs/setup.md manually:

```powershell
./.githooks/update-setup-docs.ps1
```

### View installation guide

See `docs/setup.md` for complete skill and agent installation instructions for new projects.

### Install skills with glob matching

**PowerShell:**
```powershell
./scripts/install-skills-glob.ps1 -RepoUrl "https://github.com/owner/repo" -Skill "pattern-*"
```

**Bash:**
```bash
bash scripts/install-skills-glob.sh https://github.com/owner/repo --skill 'pattern-*'
```

### Schedule session resumption

Create a Windows scheduled task for automatic session recovery:

```bat
scripts/install_resume_task.bat <session-id>
```

With custom prompt:
```bat
scripts/install_resume_task.bat <session-id> /fleet continue with work
```

## Creating Skills

All skills should include frontmatter at the top of `SKILL.md`:

```yaml
---
name: skill-name
description: "What this skill does"
---
```

When you commit a new skill with frontmatter:
1. Pre-commit hook automatically runs (via core.hooksPath)
2. Parses the skill frontmatter
3. Updates `docs/setup.md` with: `npx skills add psm8/ai --skill name`
4. Stages the updated `docs/setup.md`

This ensures `docs/setup.md` stays current with available skills in your repo.
