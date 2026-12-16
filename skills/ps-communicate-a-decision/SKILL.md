---
name: ps-communicate-a-decision
description: Writes a short decision message for people — an ADR, a decision note for the team, business or another team, or a chat summary of a choice between options. Use when recording or announcing a technical decision, or when the user says a write-up is too long or unreadable.
---

# Communicate a decision

The reader is a colleague who knows the domain. They read it once, in a few minutes, and must come away knowing what was chosen, why, and what happens next. Write the clue, not the lecture.

## Steps

### 1. Understand the domain first

- Name the one decision in a single sentence.
- Collect the reader's own vocabulary: glossary, CONTEXT.md, ADRs, class names, the words the user and the other team already use. Every concept gets the name the reader already knows; a new name only when nothing exists, defined in a few words.
- Decide what the reader already knows and leave it out.
- Separate the facts that drive the decision from details that can be settled later.

**Done when:** the decision fits one sentence and every term in it is one the reader already uses.

### 2. Write the message

Shape (titles in the user's language; light formatting, plain bullets):

```text
# <decision as a sentence>

Context:
- The facts the reader needs to accept the decision.

Considered options:
- <option> – rejected: <the reason that killed it>.
- <option> – chosen:
  - <reason>
  - <reason>

Consequences:
- Who does what, what changes.
```

- One or two sentences per point, often a few words.
- Concrete: names, numbers, owners.
- No "to confirm" points: check an open point and state the result as a fact, drop it if already done, or ask the user.
- Assume knowledge: skip definitions of things the reader works with daily.
- No links, no references to other documents beyond an ADR number, no tables.
- The repo's ADR format file, when it exists, wins on file name and numbering.

**Done when:** every line would be missed if removed.

### 3. Cut

Read it as the receiver. Delete every sentence that explains something they know, repeats a point, or belongs to implementation.

Length is what is left after the cut, never a target. A simple decision may be five lines, and that is the best outcome. A message that keeps growing past a screen is a signal that it holds a second decision or implementation detail; split or cut, don't fill.

**Done when:** a person reads it in a few minutes and can say the decision and its main reason out loud.
