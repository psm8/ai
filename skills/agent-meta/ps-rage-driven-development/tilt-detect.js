// UserPromptSubmit hook: spots loud tilt (rage, sarcastic praise, repeated correction) and points Claude at ps-rage-driven-development.
// Every flagged prompt is logged to ~/.claude/tilt-detect.log.jsonl; TILT_HOOK_MODE=shadow skips the injection.
// Strips code, logs, paths, ticket keys (ABC-123) and pasted blocks first; a lone curse never fires.
// English only. Tuned on ~6k real prompts.
// Usage as a scorer: node tilt-detect.js --score "<text>"
const fs = require("fs");
const path = require("path");

// Unicode-aware word boundaries (JS \b breaks on non-ASCII letters).
const L = "[\\p{L}\\p{N}_']";
const w = (body, flags = "iu") => new RegExp(`(?<!${L})(?:${body})(?!${L})`, flags);

const CURSE = w("f+u+c+k+\\p{L}*|fck\\p{L}*|fucing|shit\\p{L}*|wtf|da fuck|bullshit", "giu");
const RULES = [
  [3, "insult at you", w("(you|u|ur|you're|youre|are you)\\s+(\\p{L}+\\s+){0,3}(retard\\p{L}*|dumb|stupid|idiot\\p{L}*|mental|moron\\p{L}*|braindead|obsessed)")],
  [3, "insult", w("fuck off|making me (mad|angry|crazy)|pissed off|i beg you")],
  [3, "self-declared sarcasm", w("(i am|i'm|im) being sarcastic")],
  [1.5, "insult word", w("retard\\p{L}*|dumbest|idiotic|braindead")],
  [2, "stretched shout", /(\p{L})\1{4,}/iu],
  [1.5, "punctuation burst", /[?!]{3,}/u],
  [2, "repeated correction", w("i (already )?(told|said|asked) (you|it|this|that)|how many times|for the last time|for once|you keep|strike again|didn'?t we (decide|agree)|as i (said|told)|\\d+(th|rd|nd) time|1000 times|over and over")],
  [2, "sarcastic praise", w("great jo[bn]|good jo[bn]|well done|congrats|congratulations|smart guy|genius|bravo|thanks a lot|lovely|pro tip|wonderful|brilliant|top place")],
  [2, "curse aimed at the agent", w("(why|how|what) (the|tf|thr|da) (fuck|hell)|(can|could|would|will|do|did|are|were|have) (you|u) (even )?(fucking|fcking|fucing|fuckin)|(do not|don'?t|dont|stop|not) (fucking|fcking|fucing)|(you|u|that|those|this) (fucking|fcking|fucing)")],
  [1.5, "you don't understand", w("(you|u) (dont|don'?t|do not) (understand|get it)|explain yourself|come on|c'?mon")],
  [2, "stop stop", w("stop,? stop|stop (it|wtf|fucking)")],
  [1.5, "agent called out", w("are you (serious|kidding|trying to|fucking)|who are you talking to|what the fuck is (this|that)|(wtf|what the fuck) is (this|that)|did you (even|just)|you (didn'?t|did not) even|you just|you dont get it|you don'?t get it|why (the fuck|tf) (did|do|would|are) you|like,? really\\?")],
];
const SKIP = /^This session is being continued/;

function clean(text) {
  return text
    .replace(/<pasted_content[\s\S]*?<\/pasted_content>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/(^|\s)([A-Za-z]:)?[\\/][\w.\-\\/]+/g, " ")
    .replace(/^\s*(at |\[(INFO|ERROR|WARN)|Caused by|\w+Exception|\w+Error:|Traceback|File "|\d{4}-\d\d-\d\d[ T]).*$/gim, " ")
    .replace(/\b[A-Z][A-Z0-9]+-\d+\b/g, " ")
    .replace(/\b\w+[_.]\w+[\w_.]*\b/g, " ");
}

function score(raw) {
  if (!raw || raw.length > 2000 || SKIP.test(raw)) return { score: 0, reasons: [] };
  const t = clean(raw);
  let s = 0;
  const reasons = [];
  for (const [weight, name, re] of RULES) if (re.test(t)) { s += weight; reasons.push(name); }
  if (reasons.includes("sarcastic praise") && w("still|again|doesn'?t|didn'?t|broke\\p{L}*|fail\\p{L}*|error|wrong|not").test(t)) { s += 1; reasons.push("praise next to a failure"); }
  const curses = (t.match(CURSE) || []).length;
  if (curses >= 2) { s += curses >= 3 ? 3 : 2.5; reasons.push(`${curses} curses`); }
  else if (curses === 1 && s > 0) { s += 0.5; reasons.push("curse"); }
  const words = t.match(/(?<![\p{L}])\p{L}{3,}(?![\p{L}])/gu) || [];
  const caps = words.filter((x) => x === x.toUpperCase() && !/^(API|SQL|HTTP|JSON|XML|YAML|HTML|PRD|ADR|JVM|JDK|AWS|GCP|URL|TODO|DRY|SOLID|MCP|LLM|README|AGENTS|CLAUDE|SKILL|CODING|STANDARDS)$/.test(x)).length;
  if (caps >= 4 && caps / Math.max(words.length, 1) > 0.6) { s += 2.5; reasons.push("caps shouting"); }
  return { score: s, reasons };
}

const THRESHOLD = 2.5;
module.exports = { score, THRESHOLD };

if (require.main === module) {
  if (process.argv[2] === "--score") {
    process.stdout.write(JSON.stringify(score(process.argv.slice(3).join(" "))) + "\n");
    process.exit(0);
  }
  let input = "";
  process.stdin.on("data", (d) => (input += d));
  process.stdin.on("end", () => {
    let prompt = "";
    try { prompt = JSON.parse(input).prompt || ""; } catch { process.exit(0); }
    const r = score(prompt);
    if (r.score < THRESHOLD) process.exit(0);
    const mode = process.env.TILT_HOOK_MODE || "enforce";
    try {
      fs.appendFileSync(path.join(require("os").homedir(), ".claude", "tilt-detect.log.jsonl"),
        JSON.stringify({ ts: new Date().toISOString(), mode, score: r.score, reasons: r.reasons, prompt: prompt.slice(0, 300) }) + "\n");
    } catch {}
    if (mode === "shadow") process.exit(0);
    const ctx = `Tilt signal (${r.reasons.join(", ")}). If it targets your last move, load ps-rage-driven-development: name the failure as one plain fact, then run its remedy.`;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: ctx } }));
  });
}
