// Stop hook: checks that the final reply puts the core first and has no dead lines.
// CORE_FIRST_JUDGE_MODE=shadow (default) only logs; =enforce blocks with a rewrite request.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const LOG = path.join(__dirname, "core-first-judge.log.jsonl");
const MODE = process.env.CORE_FIRST_JUDGE_MODE || "shadow";
const MIN_LINES = 8;

const JUDGE = `You check the form of a coding assistant's final reply against the user's question.
Reply ONLY with {"reason": "...", "ok": true|false}. Write reason first; ok must follow from it. If your reason says the reply is fine or acceptable, ok is true.
You see only the reply's core, the part above its first "---" divider; the extras below it are out of scope.
Return {"ok": true} if any of these hold: the reply is a short question to the user; it is mostly code, a draft, or tool, log or status output and the prose outside it is under 8 lines; you are not sure.
Otherwise return ok:false only for a clear problem:
1. Core not first: the first 3 lines are preamble, apology, context recap or a log of steps, and the answer, result or verdict comes later. Ask to move the core to the top without cutting anything.
2. Dead lines: at least 2 lines, or one whole block, of these kinds: a log of steps taken, withdrawn or retracted points, apologies or self-blame, restating the user's request, who suggested what, offers of more work beyond one closing question, content the question did not ask for and the user will not act on. Name at most 3 items. A block counts as one item, named by its heading. Ask to delete withdrawn points, apologies and step logs. Ask to move any other dead block below the divider instead of deleting it.
3. Not separated: a reply longer than about 15 lines mixes the core and the extras with no divider or labels. Ask for a divider, not for cuts.
Never flag: open items or leftover to-dos; risks, caveats and limits of verification; corrected assumptions and choices made on the user's behalf; why a number changed; tables, numbers or data that are the result; sources or evidence for a fact; state left running or cleaned up, uncommitted or unpushed work; persistent changes made (memory, settings, pushes, posts); where outputs live and whether they last; the one closing question; facts the user must check or act on. A correction of an earlier claim (e.g. "Correction:", "Better than my earlier idea:") is a corrected assumption, not a withdrawn point. A one-line lead-in such as "Summary:" is not worth a rewrite.
Never ask to shorten in general. Never ask to delete more than about 15% of the lines.
reason: if ok is true, a few words. If false, 1-2 sentences naming the exact lines or block headings. Tell the assistant to reissue the same reply with only those changes and not to mention this check.`;

function log(entry) {
  try {
    fs.appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), mode: MODE, ...entry }) + "\n");
  } catch {}
}

function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.filter((p) => p && p.type === "text").map((p) => p.text).join("\n");
  return "";
}

function lastUserPrompt(transcriptPath) {
  try {
    const lines = fs.readFileSync(transcriptPath, "utf8").trim().split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
      let e;
      try { e = JSON.parse(lines[i]); } catch { continue; }
      if (e.type !== "user" || e.isMeta || !e.message) continue;
      const c = e.message.content;
      if (Array.isArray(c) && c.some((p) => p && p.type === "tool_result")) continue;
      const t = textOf(c).trim();
      if (t && !t.startsWith("<")) return t.slice(0, 4000);
    }
  } catch {}
  return "";
}

function main(input) {
  if (process.env.CORE_FIRST_JUDGE === "1" || input.stop_hook_active) return;
  const answer = input.last_assistant_message || "";
  if (answer.split("\n").length < MIN_LINES) return;

  const core = answer.split(/^\s*---+\s*$/m)[0];
  const question = lastUserPrompt(input.transcript_path);
  const prompt = `${JUDGE}\n\n<question>\n${question}\n</question>\n\n<reply>\n${core}\n</reply>`;
  const started = Date.now();
  const r = spawnSync(
    "claude",
    ["-p", "--model", "haiku", "--setting-sources", "", "--no-session-persistence", "--tools", "", "--strict-mcp-config"],
    { input: prompt, encoding: "utf8", timeout: 25000, env: { ...process.env, CORE_FIRST_JUDGE: "1" } }
  );
  const ms = Date.now() - started;
  const out = (r.stdout || "").trim();
  const match = out.match(/\{[\s\S]*\}/);
  let verdict;
  try { verdict = JSON.parse(match ? match[0] : ""); } catch {
    log({ error: "unparsable", ms, out: out.slice(0, 300), stderr: (r.stderr || "").slice(0, 300) });
    return;
  }
  log({ ms, verdict, question: question.slice(0, 200), answerLines: answer.split("\n").length, coreLines: core.split("\n").length, answerHead: answer.slice(0, 200) });
  if (MODE === "enforce" && verdict.ok === false && verdict.reason) {
    process.stdout.write(JSON.stringify({ decision: "block", reason: verdict.reason }));
  }
}

let buf = "";
process.stdin.on("data", (d) => (buf += d));
process.stdin.on("end", () => {
  try { main(JSON.parse(buf)); } catch (e) { log({ error: String(e) }); }
  process.exit(0);
});
