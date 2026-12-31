import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { publish, readClips, remove, YouTube } from "../../skills/coding/ps-walkthrough/youtube.mjs";

// A small YouTube: videos, playlists and their items, two items to a page.
let videos, playlists, items, forcedVisibility, isPlaylistNew, uploadLimit, server, youtube, folder;
const REPO = "owner/app";

const handlers = {
  "GET playlists": () => ({ items: playlists }),
  "POST playlists": (_, body) => {
    const playlist = { id: `list${playlists.length + 1}`, ...body };
    playlists.push(playlist);
    return playlist;
  },
  "GET playlistItems": (query) => {
    const all = inList(query.get("playlistId"));
    const from = Number(query.get("pageToken") ?? 0);
    return { items: all.slice(from, from + 2), ...(from + 2 < all.length && { nextPageToken: String(from + 2) }) };
  },
  "POST playlistItems": (_, { snippet }) => {
    if (isPlaylistNew) {
      isPlaylistNew = false;
      return { refused: 404, reason: "playlistNotFound" };
    }
    const list = items[snippet.playlistId] ?? (items[snippet.playlistId] = []);
    list.splice(snippet.position ?? list.length, 0, { id: `item${Math.random()}`, videoId: snippet.resourceId.videoId });
    return {};
  },
  "DELETE playlistItems": (query) => {
    for (const id of Object.keys(items)) items[id] = items[id].filter((item) => item.id !== query.get("id"));
  },
  "GET videos": (query) => ({ items: videos.filter(({ id }) => id === query.get("id")) }),
  "PUT videos": (_, { id, snippet }) => Object.assign(videos.find((video) => video.id === id), { snippet }),
};

const inList = (id) =>
  (items[id] ?? []).map((item, position) => ({
    id: item.id,
    snippet: {
      position,
      resourceId: { videoId: item.videoId },
      description: videos.find((video) => video.id === item.videoId).snippet.description,
    },
  }));

before(async () => {
  server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const chunks = await request.toArray();
    const text = Buffer.concat(chunks).toString();
    if (url.pathname === "/upload/youtube/v3/videos") {
      if (videos.length >= uploadLimit) return response.writeHead(400).end('{"reason": "uploadLimitExceeded"}');
      videos.push({ id: `video${videos.length + 1}`, ...JSON.parse(text) });
      return response.setHeader("location", `http://localhost:${server.address().port}/film`).end();
    }
    if (url.pathname === "/film") {
      const video = videos.at(-1);
      video.film = text;
      if (forcedVisibility) video.status.privacyStatus = forcedVisibility;
      return response.end(JSON.stringify(video));
    }
    const answer = handlers[`${request.method} ${url.pathname.split("/").pop()}`](url.searchParams, text && JSON.parse(text));
    if (answer?.refused) response.writeHead(answer.refused);
    else if (!answer) response.writeHead(204);
    response.end(answer && JSON.stringify(answer));
  });
  await new Promise((ready) => server.listen(0, ready));
  youtube = new YouTube("token", `http://localhost:${server.address().port}`);
});
after(() => server.close());

beforeEach(() => {
  [videos, playlists, items, forcedVisibility, isPlaylistNew, uploadLimit] = [[], [], {}, undefined, false, Infinity];
  folder = mkdtempSync(join(tmpdir(), "clips-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const film = (...names) =>
  names.map((name) => {
    writeFileSync(join(folder, `${name}.mp4`), `film of ${name}`);
    return { name, title: `Title ${name}`, description: "", file: join(folder, `${name}.mp4`) };
  });
const go = (names, options) =>
  publish(youtube, { clips: film(...names), repo: REPO, visibility: "unlisted", log: () => {}, ...options });
const playlist = (title) => playlists.find((it) => it.snippet.title === title);
const filmsIn = (title) => inList(playlist(title).id).map(({ snippet }) => snippet.resourceId.videoId);

test("new clips are uploaded into the guide and the playlist of the change", async () => {
  await go(["a", "b"], { change: "goal" });
  assert.deepEqual(videos.map(({ film }) => film), ["film of a", "film of b"]);
  assert.deepEqual(filmsIn("app"), ["video1", "video2"]);
  assert.deepEqual(filmsIn("app: goal"), ["video1", "video2"]);
  assert.deepEqual([...videos, ...playlists].map(({ status }) => status.privacyStatus), Array(4).fill("unlisted"));
});

test("a new version takes the place of the old video, which stays and links to it", async () => {
  await go(["a", "b", "c", "d"]);
  await go(["c"], { change: "goal" });
  assert.deepEqual(filmsIn("app"), ["video1", "video2", "video5", "video4"]);
  assert.deepEqual(filmsIn("app: goal"), ["video5"]);
  assert.equal(videos[2].snippet.title, "[Outdated] Title c | app");
  assert.match(videos[2].snippet.description, /https:\/\/youtu\.be\/video5/);
  assert.equal(playlists.length, 2);
});

test("a renamed playlist and the clips of another repo are told apart", async () => {
  await go(["a"]);
  playlists[0].snippet.title = "My guide";
  await go(["a"], { repo: "owner/other" });
  await go(["a"]);
  assert.deepEqual(filmsIn("My guide"), ["video3"]);
  assert.deepEqual(filmsIn("other"), ["video2"]);
});

test("a video that is more visible than wanted stops the run", async () => {
  forcedVisibility = "public";
  await assert.rejects(go(["a", "b"], { visibility: "private" }), /video1 public, not private/);
  assert.equal(videos.length, 1);
});

test("a playlist YouTube does not know yet is tried again", async () => {
  isPlaylistNew = true;
  await go(["a"]);
  assert.deepEqual(filmsIn("app"), ["video1"]);
});

test("a run stopped by the upload limit goes on where it stopped", async () => {
  uploadLimit = 1;
  await assert.rejects(go(["a", "b"], { change: "goal", commit: "c1" }), /limit of today/);
  uploadLimit = Infinity;
  await go(["a", "b"], { change: "goal", commit: "c1" });
  assert.deepEqual(videos.map(({ film }) => film), ["film of a", "film of b"]);
  assert.deepEqual(filmsIn("app: goal"), ["video1", "video2"]);
  await go(["a"], { change: "other", commit: "c1" });
  assert.deepEqual(filmsIn("app: other"), ["video3"]);
  await go(["a"], { commit: "c2" });
  assert.deepEqual(filmsIn("app"), ["video4", "video2"]);
});

test("a run started again late leaves a newer film in place", async () => {
  uploadLimit = 1;
  await assert.rejects(go(["a", "b"], { commit: "c1", run: 9 }), { exitCode: 75 });
  uploadLimit = Infinity;
  await go(["b"], { commit: "c2", run: 10 });
  await go(["a", "b", "c"], { commit: "c1", run: 9 });
  assert.deepEqual(videos.map(({ film }) => film), ["film of a", "film of b", "film of c"]);
  await go(["b"], { commit: "c3", run: 11 });
  assert.deepEqual(filmsIn("app"), ["video1", "video4", "video3"]);
});

test("a removed clip leaves all playlists and is marked", async () => {
  await go(["a", "b"], { change: "goal" });
  await remove(youtube, { names: ["a"], repo: REPO, log: () => {} });
  assert.deepEqual([filmsIn("app"), filmsIn("app: goal")], [["video2"], ["video2"]]);
  assert.equal(videos[0].snippet.title, "[Outdated] Title a | app");
  await assert.rejects(remove(youtube, { names: ["x"], repo: REPO }), /no video of x/);
});

test("a clip without a title is refused before anything is uploaded", () => {
  writeFileSync(join(folder, "a.mp4"), "");
  assert.throws(() => readClips(folder), /a\.mp4 has no a\.json/);
  writeFileSync(join(folder, "a.json"), '{"title": "Goal"}');
  assert.deepEqual(readClips(folder).map(({ name, title }) => [name, title]), [["a", "Goal"]]);
});
