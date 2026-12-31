import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { retry } from "../../skills/coding/ps-walkthrough/film-retry.mjs";

const NOW = Date.parse("2027-01-10T12:00:00Z");
const hoursAgo = (hours) => new Date(NOW - hours * 3_600_000).toISOString();
let runs, isOn, restarted, onLook, server;

before(async () => {
  server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(request.url, "http://localhost");
    const path = pathname.replace("/repos/owner/app/actions/", "");
    const [, id, what] = path.split("/");
    const answer = (body) => response.end(body && JSON.stringify(body));
    if (request.method === "PUT") return (isOn = what === "enable"), answer();
    if (request.method === "POST") return assert.equal(what, "rerun-failed-jobs"), restarted.push(Number(id)), answer();
    if (what === "jobs") {
      const { stopped, conclusion } = runs.find((run) => run.id === Number(id));
      const steps = [{ name: "try again tomorrow", conclusion, completed_at: stopped }];
      return answer({ jobs: [{ name: "app", steps: [] }, { name: "publish", steps }] });
    }
    const since = searchParams.get("created").slice(1);
    answer({ workflow_runs: runs.filter(({ created }) => created > since) });
    onLook();
  });
  await new Promise((ready) => server.listen(0, ready));
});
after(() => server.close());
beforeEach(() => ([runs, isOn, restarted, onLook] = [[], true, [], () => {}]));

const stopped = (id, hours, more) => ({ id, run_number: id, created: hoursAgo(hours + 1), stopped: hoursAgo(hours), conclusion: "success", ...more });
const go = () => retry({ repo: "owner/app", token: "t", base: `http://localhost:${server.address().port}`, now: NOW, log: () => {} });

test("runs stopped a day ago start again, the two oldest first", async () => {
  runs = [stopped(4, 25), stopped(3, 26), stopped(2, 27)];
  await go();
  assert.deepEqual([restarted, isOn], [[2, 3], true]);
});

test("a run stopped less than a day ago waits, and the workflow stays on", async () => {
  runs = [stopped(1, 23)];
  await go();
  assert.deepEqual([restarted, isOn], [[], true]);
});

test("failed for another reason or too old: nothing starts and the workflow goes off", async () => {
  runs = [stopped(1, 30, { conclusion: "skipped" }), stopped(2, 24 * 7)];
  await go();
  assert.deepEqual([restarted, isOn], [[], false]);
});

test("a film run that stops during the look keeps the workflow on", async () => {
  onLook = () => (isOn = true);
  await go();
  assert.equal(isOn, true);
});
