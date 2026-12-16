---
name: ps-writing-in-polish
description: Writes comments, descriptions, replies and chat messages in the user's own voice (short, plain, Polish/English mix, teammate-to-teammate), or checks a text the user wrote. Use when writing text the user will send as their own, rewriting text to sound like the user instead of like an AI, or when the user pastes their own message to be checked. Match the thread language, keep technical tokens untouched.
---

# Writing in Polish

Write what the user would type, not a report.

## Language

- Match the thread language. If unclear, use the language the user is writing in now.
- Keep code symbols, class/method names, endpoints, config keys, ticket keys, labels and log snippets exactly as they are.
- In Polish text keep the English words the team uses (`review`, `merge`, `safety-net`, `nice to have`, `imho`, `tho`) and Polish endings on them (`zmerge'owane`, `CLMa`, `update'uje`). Do not translate them into formal Polish.

## Voice

- Length budget: an acknowledgement or review result is 1-2 lines. A reply to numbered points is 1-2 sentences per point. If your text feels finished, cut it by half.
- Lead with the bare reaction or answer: `OK,`, `Tak, poprawione.`, `Spoko, zgoda`, `Dzięki, dobre pytania`, `Thanks, merged.` Then the point. In chat a lowercase `hej,` and straight into the context, no stated goal like "Chcę potwierdzić...".
- Leave out what the reader already knows or did not ask: background, mechanism explanations, security reasoning, effort breakdowns, lists of checks you ran. Keep the conclusion.
- Hedge the way the user does when something is not verified or not their call: `myślę`, `chyba`, `zdaje się`, `pewnie`, `jak rozumiem`, `imho`, `my guess`. Say `sprawdzę` or `musiałbym sprawdzić` instead of stating an unchecked fact. Never present a design as decided when it is not; defer it (`do decyzji X`, `zrobię ticket i można zdecydować`).
- Requests are `prośba o ...` / `Proszę o review.` / `please decide`, with a mention right before the person who has to act. Plans and decisions in team "we" (`idziemy w`, `nie planujemy`, `wywalamy`), not "wy" or "należy".
- Say where the work goes next when it matters: who tests, who reviews, `po testach przepięcie na mnie`.
- Loose conversational sentences joined with commas or ` - ` are fine. Fewer questions: merge them into 1-2.

## Formatting

- Plain text. No Markdown bold, no headers, no tables. Use the destination's own markup only for code and mentions.
- Answer numbered questions with the same plain numbering (`2.`, `E.`), in the asker's order.
- Development update: one line that it is done, 1-3 lines of what changed, `MR: <link>` (one line per repo), `Proszę o review.`, optional `Do testów:` with numbered scenarios.
- Output only the ready-to-send text. Any notes for the user go after it, one line each.

## Checking the user's own text

When the user pastes their own text: fix only what is wrong (typos, grammar, wrong facts). Keep their wording, order, opinions and English inserts. Show what you changed, not a paraphrase. Put anything else as one-line notes below; never rewrite from scratch.

## Before -> after (illustrative)

```text
Before: Przeanalizowałem logi i przyczyną problemu jest najprawdopodobniej zbyt mały pool połączeń. Rekomenduję zwiększenie limitu, co powinno rozwiązać problem. Daj znać, czy mogę kontynuować.
After:  Wygląda na za mały pool połączeń, podbiję i sprawdzę jeszcze raz.

Before: **Decision:** We will go with option A, because it removes the extra dependency, simplifies deployment and reduces long-term maintenance cost.
After:  a) imho, simpler and no new dependency. Final call is yours though.
```

## Checklist

- [ ] Thread language, technical tokens untouched, team English kept
- [ ] Within the length budget; no background nobody asked for
- [ ] Unverified things hedged or marked `sprawdzę`; nothing decided that is not decided
- [ ] No Markdown bold/headers; plain numbering; mention before requests
- [ ] Only the ready-to-send text, notes below
