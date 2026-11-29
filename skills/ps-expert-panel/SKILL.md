---
name: ps-expert-panel
description: Top-5 debate on an open question. Claude's list, the user's list, then a blind Haiku/Sonnet/Opus panel scores the merged items.
disable-model-invocation: true
---

# Expert Panel

For a question with no single right answer ("what does a developer need in the AI era?", "why use Kafka?"), produce two lists, argue them out, then get a blind score from a panel.

## Steps

1. **Your top 5.** Answer with five items, one short paragraph each. Add a "when not / caveat" line if the topic has one. Then wait for the user's list.
2. **React.** For each of the user's items, say whether you agree, disagree, or partly agree, and give the reason. Give a clear verdict on every direct question the user asked: what they got right and what they missed. Concede your own items wherever the user's argument is stronger.
3. **Merge.** Make one list of all distinct items, with duplicates collapsed. Reword any item that reads weakly so a judge sees what it means. Keep every item at the same length and level of detail, because an item phrased as a bundle of virtues gets an inflated score.
4. **Blind brief.** Write one prompt and send it unchanged to three background agents, using the models haiku, sonnet and opus, all launched in parallel. The brief contains:
   - Context: who the question is about, where, and when.
   - The items in shuffled order, with no attribution and none of your opinions.
   - Tasks:
     - Score each item 1–10, using the full scale.
     - Rank the items, with one sentence of justification each.
     - Point out overlaps, weak or easily attacked items, and anything missing.
     - Do one extra task suited to the topic, such as classifying traits as root or derived, or writing the ideal spoken answer to an interview question.
5. **Report** once all three judges have returned:
   - A table with each judge's score and the average. Mark which items are the user's.
   - Where each side lost points, and why.
   - What every judge said was missing.
   - Your own disagreements with the panel, if you have any.
   - A closing one-paragraph synthesis or ideal answer.

## Completion criteria

- Every question the user asked has an explicit verdict.
- All three judges received the same brief, and none of them saw who proposed which item.
- The report shows each judge's scores, so any split between them stays visible.
