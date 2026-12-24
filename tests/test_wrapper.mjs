import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOLS,
  buildActorInput,
  callTool,
  handleJsonRpc,
  summarizeArchive,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SAMPLE_ROWS = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "examples", "live-sample-archive.json"), "utf8")
);

test("JSON-RPC initialize, ping, and tools/list return all 4 tools", async () => {
  const init = await handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, SERVER_NAME);

  const ping = await handleJsonRpc({ jsonrpc: "2.0", id: 2, method: "ping" });
  assert.deepEqual(ping.result, {});

  const listed = await handleJsonRpc({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  assert.equal(listed.result.tools.length, TOOLS.length);
  assert.deepEqual(
    listed.result.tools.map((t) => t.name),
    [
      "search_reddit_archive",
      "fetch_reddit_threads",
      "search_reddit_comments",
      "summarize_reddit_archive",
    ]
  );
  for (const tool of listed.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("buildActorInput validates scopes and strips r/ and u/ prefixes", () => {
  const payload = buildActorInput({
    subreddits: ["r/Python", "rust"],
    authors: ["u/spez"],
    searchQuery: "asyncio",
    afterDate: "2026-01-01",
    beforeDate: "2026-02-01",
    sortOrder: "oldest",
    minScore: 5,
    maxPosts: 25,
    includeComments: true,
    maxCommentsPerPost: 10,
  });
  assert.deepEqual(payload.subreddits, ["Python", "rust"]);
  assert.deepEqual(payload.authors, ["spez"]);
  assert.equal(payload.sortOrder, "oldest");
  assert.equal(payload.maxPosts, 25);
  assert.equal(payload.includeComments, true);
  assert.equal(payload.maxCommentsPerPost, 10);

  assert.throws(() => buildActorInput({}), /at least one subreddit, author, or postId/);
  assert.throws(() => buildActorInput({ commentQuery: "python" }, { mode: "comments" }), /subreddit or author/);
  assert.throws(() => buildActorInput({}, { mode: "threads" }), /postIds/);
});

test("summarizeArchive aggregates posts, comments, date span, and sources", () => {
  const summary = summarizeArchive(SAMPLE_ROWS);
  assert.equal(summary.actorUrl, ACTOR_URL);
  assert.equal(summary.totalRows, 4);
  assert.equal(summary.postCount, 2);
  assert.equal(summary.commentCount, 2);
  assert.equal(summary.uniqueAuthorCount, 3);
  assert.equal(summary.subreddits.Python, 4);
  assert.equal(summary.flairs.Showcase, 2);
  assert.equal(summary.dataSources["arctic-shift-archive"], 4);
  assert.equal(summary.topScoredPosts.length, 2);
});

test("tools/call invokes Apify sync endpoint with Bearer token and maxTotalChargeUsd", async () => {
  let seenUrl = "";
  let seenAuth = "";
  let seenBody = null;
  const mockFetch = async (url, init) => {
    seenUrl = url;
    seenAuth = init.headers.Authorization;
    seenBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      json: async () => SAMPLE_ROWS,
      text: async () => JSON.stringify(SAMPLE_ROWS),
    };
  };

  const resp = await handleJsonRpc(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "fetch_reddit_threads",
        arguments: { postIds: ["1yn6brj", "1yn62uf"], maxCommentsPerPost: 5, maxTotalChargeUsd: 0.5 },
      },
    },
    { token: "apify_test_token", fetchImpl: mockFetch }
  );

  assert.equal(resp.result.isError, undefined);
  assert.equal(seenAuth, "Bearer apify_test_token");
  assert.match(seenUrl, /maxTotalChargeUsd=0\.5/);
  assert.deepEqual(seenBody.postIds, ["1yn6brj", "1yn62uf"]);
  assert.equal(seenBody.includeComments, true);
  assert.equal(resp.result.structuredContent.count, 4);

  const summaryData = await callTool(
    "summarize_reddit_archive",
    { subreddits: ["Python"], maxPosts: 5, includeComments: true },
    { token: "apify_test_token", fetchImpl: mockFetch }
  );
  assert.equal(summaryData.postCount, 2);
  assert.equal(summaryData.commentCount, 2);
});
