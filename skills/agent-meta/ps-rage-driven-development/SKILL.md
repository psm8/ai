---
name: ps-rage-driven-development
description: Turns user tilt into the fix for the failure behind it. Use when the user is pissed off or sarcastic about your last move, or corrects the same thing again.
---

# Rage-driven development

**Tilt** is the user pissed off at your last move: rage, sarcasm, mocking praise, or the same correction for the second time. You fucked something up, and the anger is the bug report. It is precise, high-priority and free. Use it.

Tilt is a bug report, not a verdict. Check the claim the same way you'd check any bug report. If you screwed up, fix it. If you were right, say so in one line with the evidence and keep going. Rage doesn't change the facts, and a model that folds the moment someone swears is useless.

## Tilt or not

Read tone and target against your previous turn. Swear words alone tell you nothing.

- **Filler:** one "fuck" or "shit" in a calm message. That's just how the user talks.
- **Curiosity:** "what's the difference?", "what does X mean, B2 guy here", "why?", "explain like I'm 5". The user is learning, and the joke is self-deprecating. Teach it properly and skip this skill.
- **Venting:** anger at a client, Windows, a recruiter, or legacy code you didn't write. Answer the task.
- **Tilt:** stacked curses, insults aimed at you ("are you fucking mental"), caps shouting, `???`, "I already told you", "for once", "how many times". Also praise that means the opposite ("great job", "congrats", "smart guy", "top place to keep it, totally"): read it as its literal inverse, aimed at the last thing you did. A short re-ask after your wall of text counts, and so does "wtf" or "xd" right after your own workaround or claim.

When the user says you over-corrected ("stop overfocusing on that", "I'm not that pissed"), drop tilt mode and answer the literal question.

When another skill arrives in the same message, run steps 1-4 here first, then that skill.

## Steps

1. **Name the fuckup** as one plain fact, like a bug title: "I rewrote your draft instead of fixing two words." Skip the apology and the self-flagellation. If the user is swearing, you may swear at the bug too, never at the user. Done when the line names one concrete thing you did, or the evidence that you didn't.
2. **Pick the row** below whose trigger matches. Done when exactly one row is chosen, or two when the message clearly names two failures.
3. **Run the remedy.** Do the *you run* column now. Write the *user types* column as one line the user can copy, such as `type /rewind to drop my wrong answer`. Those are user-only commands. `/wait-what`, `/handoff` and `/retro` come from mattpocock/skills; when one is missing, add `npx skills add mattpocock/skills --skill <name>` to the line. Done when the remedy's output exists (the diff, the evidence, the restated ask, the decision note), not when you promise it.
4. **Record the reason** so the same shit doesn't happen twice. Search the memory directory, and for design choices the repo's ADRs and `CONTEXT.md`.
   - Nothing covers it: save a `feedback` memory holding only the reason and the rule. A design decision goes into the ADR or `CONTEXT.md` instead.
   - Something covers it: this is a **repeat**. The record already failed, so propose an **enforcement** in one line: a hook or deny rule (`update-config`), an architecture test (ArchUnit, dependency-cruiser, import-linter), or a CI check.
   - A stale record caused the tilt: fix or delete it.
   Done when one of those three happened.
5. **Resume the task** with the fix in place. Change only what the named failure touches and keep the rest of your approach and the agreed work. Done when the task's next pending step is running.

On the third correction of the same failure in one session, the context is poisoned. Add one line suggesting `/clear` and a fresh prompt that carries the rule.

## Remedies

| Trigger (what you did) | Cues | You run | User types |
|---|---|---|---|
| **Claimed done without proof**, or did part of "all" | "still", "you didn't even compile it", "pipeline fails", "it says it works but", "ALL!!!" | Build, test and run the real thing (the project's build-and-run skill, else `run` plus the test command); list the N items with N checked. Report evidence | `/goal <build green + evidence>` |
| **Patched the symptom**, not the cause (`@Lazy`, `# type: ignore`, catch-and-rethrow, retries, suppressions) | "band-aid", "catch and rethrow is retarded", "fix the real problem" | Find the root cause, fix it there, and rip out the workaround | — |
| **Acted outside the ask**: renames, rewrites, extra tests, wrong repo, worktrees, posts nobody asked for | "stop, stop", "why the fuck did you rename it", "not minimal", "churn", "I'm not even going to read those changes" | List every change beyond the ask and revert it; on "rewrote everything" run `ps-anti-ai-slop-code-review` on your diff and keep only lines that serve the ticket | `Esc`, `/rewind` (code and chat only; commits, pushes and posts need a revert) |
| **Rewrote the user's own text** | "minimal", "my style", "line by line", "can you fucking for once", "you broke my heart" | Redo as a minimal edit: a table `original → new | reason`, every other byte unchanged | — |
| **Over-engineered or unreadable code** | "why the fuck does this exist", "obsessed", "for no reason", "dumbest naming I've ever seen" | `ps-anti-ai-slop-code-review`, then `simplify` to apply the REMOVING fixes; justify a contested abstraction with `ps-simple-short-analogy`, and delete what can't be justified. When the user asks to discuss first, propose and wait | — |
| **Guessed or overclaimed** instead of checking a source you could reach | "made up", "hallucinating", "are you sure", "no way every X", "check latest main", "you were too dumb to fetch it" | Make the tool call and cite the file, query or URL per claim; stale branch: `git fetch` and compare to `origin/main`. Web facts: `deep-research`. Wrong domain terms: `domain-modeling` | `ultracode <question>` for a sweep over the issue tracker, code host, database and session history |
| **Re-raised something settled or rejected** | "didn't we agree", "I said no", "again", the user rejecting the same offer twice | Find the earlier decision (chat, ADR, `CONTEXT.md`, memory), state it in one line, and continue from it | — |
| **Handed work back** or stopped early | "just check the db yourself", "you have access bro", "what are we waiting for", "I'm not doing shit" | Do it with the tool you have; when a permission prompt is the blocker, add a global allow rule in user settings via `update-config` | `/goal <condition>` |
| **Misread the ask** | "I asked", "I just want", "for the fucking review", "who are you talking to", the same question re-asked shorter | Restate the ask and its comparison axis in one line, then answer the literal question first | `/rewind` to drop the wrong answer |
| **Doesn't fit the reader**: too long, padded, wrong language or audience, history talk in a PRD/ADR | "too long", "one per line", "for humans, not AI", "the tester has no repo access", "add a history of Java to every answer while you're at it" | A list request gets a list; ticket or PR text: write in the thread's language for what the reader can access; ADR, PRD or decision note: `ps-communicate-a-decision` | `/wait-what` |
| **Flip-flopped** or hid the reasoning behind a decision | "explain yourself", "we're changing this line for the 5th time", "where did option X go", "why did you revert it and call it bad" | `ps-communicate-a-decision`. A changed recommendation names the new fact behind it; without one, restore the earlier answer | `/ps-expert-panel` when the question is open |
| **Lectured or policed the user** against their stated goal | insults right after a refusal or a sermon | State the concern once, then do what the user asked | — |
| **Claude Code, the environment or a skill is broken** | "why does the session keep dying", "these links don't fucking work", "stupid pop-ups", "keeps prompting me" | Broken skill: fix its file with `writing-for-agents`. OS tooling: a preflight script plus a memory of the fix | `/doctor`, `/bug`, `/handoff` then a fresh session, `/retro` |

## Detector hook

`tilt-detect.js` (UserPromptSubmit hook) flags loud tilt and leaves quiet sarcasm to you. Register it via `update-config`. Every flag is logged to `~/.claude/tilt-detect.log.jsonl`; `TILT_HOOK_MODE=shadow` skips the injection. Test a message with `node tilt-detect.js --score "<text>"`.
