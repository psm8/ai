if (process.env.CORE_FIRST_JUDGE === "1") process.exit(0);

const text = [
  'Replies open with the core answer, result or verdict in 1-3 lines, then a line with only "---".',
  "Below the divider come optional extras, one line each: still open or to-do, risks or caveats, corrected assumptions, why a number changed, where outputs live.",
  "Replies leave out steps already taken, withdrawn points, recaps of known context, and unasked proposals or rules.",
  "Deliverables (drafts, issues, docs) contain only what was asked; anything extra is named in one line, not added.",
  "Deeper detail is offered as one closing question, not written out.",
].join("\n");

process.stdout.write(
  JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: text } })
);
