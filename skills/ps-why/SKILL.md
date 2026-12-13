---
name: ps-why
description: Ask Hindsight memory why something in the current repo is the way it is, then check every commit, branch, MR and file claim in the answer against git before reporting it.
disable-model-invocation: true
argument-hint: <question about a past decision>
---

# Why

Hindsight `reflect` answers "why" questions well and cites history badly: the rules and the reasons hold up, while commit SHAs, "merged" status and file:line pointers are what a past session _did_, not what landed. Treat every citation as a **lead** and every lead as unverified until git says otherwise.

## Steps

1. **Ask.** Call `mcp__hindsight__hindsight_reflect` with the user's question, verbatim plus any repo/area they named. The tool resolves the current repo's bank itself. A reflect takes about a minute; say so once, then wait.
   - Tool missing or erroring: run `hindsight_diagnose`, report what it says, and stop.
   - Empty or "no memory" answer: say memory has nothing on it, and stop.
   - Done when you hold the full answer text.

2. **Collect leads.** List every checkable claim in the answer:
   - commit SHAs (7-40 hex), with what the answer says each one did;
   - "merged", "on main", "landed", "pushed" statements;
   - MR/PR/issue numbers tied to a state (open, merged, draft);
   - file paths, `file:line` pointers, ADR numbers, quoted identifiers and literal values.
   - Done when every SHA, path and state claim in the answer is on the list.

3. **Verify each lead in git**, in the repo the claim belongs to (the workspace may hold several repos: match by path or remote). `git fetch -q` first. Find the base branch from the remote HEAD, or from the MR's target when the answer names one.
   - SHA: `git cat-file -e <sha>` exists? `git branch -r --contains <sha>` pushed where? `git merge-base --is-ancestor <sha> <base>` merged? Not found → search the subject with `git log --all -F --grep="<subject>"`: rebased copies get new SHAs.
   - Does the commit do what the answer says? Read `git show --stat --format=%s%n%b <sha>`; a commit credited to the wrong operation or feature is a ❌.
   - File/line/identifier: `git show <base>:<path>` and `git grep -n "<identifier>" <base> --`. Lines drift, so report the current line.
   - MR state: use the GitLab or GitHub tools when available; otherwise mark it ⚠️ unverified.
   - Done when every lead has a verdict: ✅ holds, ⚠️ partly holds or unverifiable, ❌ wrong.

4. **Report.**
   - Open with the answer to the question in 1-3 lines, built only from what survived step 3.
   - Then a blockquote crediting memory: `> 🧠 **From Hindsight memory** — <the facts used>`.
   - Then a table: claim · verdict · evidence (`branch:path:line` or the git output that settles it).
   - Call out separately any local-only commit (exists, on no remote branch): it is either unpushed work or something dropped.
   - End with what memory itself flagged as open or uncertain, if anything.
