# core-first

Claude Code hooks that make replies open with the answer and keep optional extras below a `---` divider.

- `core-first-reminder.js` (UserPromptSubmit) adds a five-line reply-shape reminder to every prompt.
- `core-first-judge.js` (Stop) sends the user's question and the reply's core (the part above the first `---`) to Haiku through `claude -p`. When the core isn't first or has dead lines, it blocks the reply with a rewrite request. It skips replies under 8 lines, and on a timeout or error the reply passes unchanged. It is tuned to fire rarely.

## Install

Copy both files to `~/.claude/hooks/` and merge into `~/.claude/settings.json`:

```json
{
  "env": { "CORE_FIRST_JUDGE_MODE": "shadow" },
  "hooks": {
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "command": "node \"C:\\Users\\<you>\\.claude\\hooks\\core-first-reminder.js\"", "timeout": 10 }] }
    ],
    "Stop": [
      { "hooks": [{ "type": "command", "command": "node \"C:\\Users\\<you>\\.claude\\hooks\\core-first-judge.js\"", "timeout": 40 }] }
    ]
  }
}
```

`shadow` only logs verdicts to `core-first-judge.log.jsonl` next to the script. Switch to `enforce` once the log looks right.
