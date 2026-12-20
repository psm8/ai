---
name: ps-tune-skill
description: Tunes a skill on the user's real texts. Variants are blind-ranked on a held-out test set, and the current skill is kept unless one clearly wins. User-invoked.
disable-model-invocation: true
---

# Tune a skill on real examples

Make a skill's output come closer to what the user actually writes, with evidence that it does. The user's own texts are the ground truth; a variant earns its place only on a held-out test set it was never tuned on. Less is more: limited data overfits fast.

Fits skills whose output the user also writes themselves (messages, comments, decision notes, reviews). For code skills use tests or pass/fail evals instead.

## Steps

1. **Collect.** Ask the user which skill and where their examples are. Build `items.json` in the scratchpad, one item per real text: `id`, `kind`, `language`, `context` (what it replies to, audience, where it goes), `user_version` (exactly what the user sent), and `claude_draft` when the user rewrote one of your drafts. Drop texts that are your output posted unedited. Put the user's corrections of past drafts ("too long", "never say X") one per line in `feedback.md`. Done when every source the user named is read. Under 15 items, stop and say the result would be noise.
2. **Split.** Pick about a third as the test set, spread across kinds, languages and dates. Fix the split before anyone proposes anything; test ids never reach a proposer.
3. **Brief.** One agent writes a neutral content brief per test item: audience, destination, and every fact, claim and ask, as plain bullets. Done when a writer could produce the text from the brief alone with no wording, order, tone or formatting leaked from `user_version`.
4. **Propose.** Three agents in parallel, each from a different angle: *minimal edit* (change only lines the evidence says get rewritten), *lean rewrite* (shorter, only rules the evidence supports), and one angle the skill itself suggests (e.g. *voice-first* for a writing skill). Each reads the current skill, `feedback.md` and the train items only. Constraints for all:
   - Every rule backed by at least 2 train items or feedback lines.
   - No names, projects, ticket keys or domain facts.
   - Any format the user names as fixed stays intact (e.g. an ADR shape).
5. **Generate.** For each variant, plus the current skill and no skill at all, two independent writers draft every test brief. A writer sees only its skill text and the briefs.
6. **Judge.** Three judges, each with a different shuffle of the anonymous candidates, rank every candidate per item by closeness to `user_version` as a whole: what is said and left out, length, structure, register, word choice, hedging, language mix. Typos in the real text and facts a writer could not know do not count.
7. **Decide.** Score mean rank (lower is better) and wins per variant. The gap between the two writers of one variant is the noise floor. Keep the current skill unless a variant beats it by more than that; between variants within noise, take the shorter.
8. **Report.** A table of mean rank and wins per variant, the noise floor, the winner and its rationale lines, and the diff against the current skill. Change the skill only after the user approves.

Run steps 3 to 7 as one Workflow: briefs, proposals and drafts are its intermediate data, and the judges never see which variant wrote what. Each run spends dozens of agents, so tune a skill every few months, not every week.
