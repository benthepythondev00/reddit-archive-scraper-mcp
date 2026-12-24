#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * Reddit Archive Scraper - Historical Posts and Comments by Date on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/reddit-archive-scraper
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~reddit-archive-scraper/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "reddit-archive-scraper-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~reddit-archive-scraper";
export const ACTOR_URL = "https://apify.com/benthepythondev/reddit-archive-scraper";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const MAX_SUBREDDITS = 50;
export const MAX_AUTHORS = 50;
export const MAX_POST_IDS = 5000;
export const MAX_POSTS_CAP = 500000;
export const MAX_COMMENTS_PER_POST = 10000;
export const VALID_SORT_ORDERS = new Set(["newest", "oldest", "top"]);

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

export const TOOLS = [
  {
    name: "search_reddit_archive",
    description:
      "Fetch historical Reddit posts (and optional comments) by subreddit, author, or post ID with exact UTC date range, keyword, score, and sort filters via benthepythondev/reddit-archive-scraper on Apify. No Reddit login or Reddit API key required.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        subreddits: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_SUBREDDITS,
          description: "Subreddit names without r/ (up to 50). Required unless authors or postIds is provided.",
        },
        authors: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_AUTHORS,
          description: "Reddit usernames without u/ (up to 50) to fetch archived posts across all subreddits.",
        },
        postIds: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_POST_IDS,
          description: "Exact post IDs (e.g. 1yn6brj), t3_ fullnames, or reddit.com comment URLs (up to 5,000).",
        },
        authorHistory: {
          type: "boolean",
          default: false,
          description: "Also return archived comments for listed authors.",
        },
        searchQuery: {
          type: "string",
          description: "Optional keyword filter inside the selected subreddits, authors, or postIds.",
        },
        sortOrder: {
          type: "string",
          enum: ["newest", "oldest", "top"],
          default: "newest",
          description: "Ordering: newest, oldest, or top (highest score among newest 5,000 matches).",
        },
        minScore: {
          type: "integer",
          minimum: -1000000,
          maximum: 1000000,
          description: "Optional minimum Reddit score for posts and comments.",
        },
        afterDate: {
          type: "string",
          description: "Inclusive UTC start date (YYYY-MM-DD or ISO-8601 timestamp).",
        },
        beforeDate: {
          type: "string",
          description: "Exclusive UTC end date (YYYY-MM-DD or ISO-8601 timestamp).",
        },
        maxPosts: {
          type: "integer",
          minimum: 1,
          maximum: MAX_POSTS_CAP,
          default: 10,
          description: "Maximum posts to return across all scopes (comments are additional).",
        },
        includeComments: {
          type: "boolean",
          default: false,
          description: "Also fetch archived comments for each post (adds depth, parent_id, post_id).",
        },
        maxCommentsPerPost: {
          type: "integer",
          minimum: 1,
          maximum: MAX_COMMENTS_PER_POST,
          description: "Optional cap on comments fetched per post when includeComments is true.",
        },
        maxTotalChargeUsd: {
          type: "number",
          minimum: 0.01,
          maximum: 100,
          description: "Optional Apify run spending cap in USD.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "fetch_reddit_threads",
    description:
      "Fetch specific historical Reddit posts by post ID, t3_ fullname, or reddit.com URL along with their archived comment threads and reply depth.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      required: ["postIds"],
      properties: {
        postIds: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_POST_IDS,
          description: "Post IDs (e.g. '1yn6brj'), t3_ fullnames, or full reddit.com comment URLs.",
        },
        includeComments: {
          type: "boolean",
          default: true,
          description: "Include archived comments for each thread (default true).",
        },
        maxCommentsPerPost: {
          type: "integer",
          minimum: 1,
          maximum: MAX_COMMENTS_PER_POST,
          description: "Optional cap on comments per post.",
        },
        minScore: {
          type: "integer",
          minimum: -1000000,
          maximum: 1000000,
        },
        maxTotalChargeUsd: {
          type: "number",
          minimum: 0.01,
          maximum: 100,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "search_reddit_comments",
    description:
      "Search archived Reddit comment bodies by keyword inside one or more subreddits or authors for a UTC date window. Returns flat comment rows (type: 'comment').",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      required: ["commentQuery"],
      properties: {
        commentQuery: {
          type: "string",
          minLength: 1,
          description: "Keyword to search in archived comment bodies.",
        },
        subreddits: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_SUBREDDITS,
          description: "Subreddits to scope the comment search (required unless authors is set).",
        },
        authors: {
          type: "array",
          items: { type: "string" },
          maxItems: MAX_AUTHORS,
          description: "Authors to scope the comment search (required unless subreddits is set).",
        },
        afterDate: { type: "string" },
        beforeDate: { type: "string" },
        sortOrder: { type: "string", enum: ["newest", "oldest", "top"], default: "newest" },
        minScore: { type: "integer", minimum: -1000000, maximum: 1000000 },
        maxPosts: {
          type: "integer",
          minimum: 1,
          maximum: MAX_POSTS_CAP,
          default: 25,
          description: "Row cap for returned comments.",
        },
        maxTotalChargeUsd: { type: "number", minimum: 0.01, maximum: 100 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "summarize_reddit_archive",
    description:
      "Fetch historical Reddit posts (and optional comments) and return an aggregated summary: total posts, total comments, unique authors, UTC date span, top subreddits, top flairs, archive data sources, and highest-scored posts.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        subreddits: { type: "array", items: { type: "string" }, maxItems: MAX_SUBREDDITS },
        authors: { type: "array", items: { type: "string" }, maxItems: MAX_AUTHORS },
        postIds: { type: "array", items: { type: "string" }, maxItems: MAX_POST_IDS },
        searchQuery: { type: "string" },
        sortOrder: { type: "string", enum: ["newest", "oldest", "top"], default: "newest" },
        minScore: { type: "integer", minimum: -1000000, maximum: 1000000 },
        afterDate: { type: "string" },
        beforeDate: { type: "string" },
        maxPosts: { type: "integer", minimum: 1, maximum: MAX_POSTS_CAP, default: 20 },
        includeComments: { type: "boolean", default: false },
        maxCommentsPerPost: { type: "integer", minimum: 1, maximum: MAX_COMMENTS_PER_POST },
        maxTotalChargeUsd: { type: "number", minimum: 0.01, maximum: 100 },
      },
      additionalProperties: false,
    },
  },
];

function cleanStringList(value, fieldName, maxLen, stripPrefix = null) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array of strings`);
  }
  const items = [];
  for (const raw of value) {
    if (raw === undefined || raw === null) continue;
    let s = String(raw).trim();
    if (!s) continue;
    if (stripPrefix && s.toLowerCase().startsWith(stripPrefix)) {
      s = s.slice(stripPrefix.length);
    }
    if (s) items.push(s);
  }
  if (items.length > maxLen) {
    throw new Error(`${fieldName} supports at most ${maxLen} entries per run`);
  }
  return items;
}

export function buildActorInput(args = {}, { mode = "search" } = {}) {
  const subreddits = cleanStringList(args.subreddits, "subreddits", MAX_SUBREDDITS, "r/");
  const authors = cleanStringList(args.authors, "authors", MAX_AUTHORS, "u/");
  const postIds = cleanStringList(args.postIds, "postIds", MAX_POST_IDS);

  if (mode === "threads") {
    if (postIds.length === 0) {
      throw new Error("Provide at least one entry in postIds");
    }
  } else if (mode === "comments") {
    const cq = typeof args.commentQuery === "string" ? args.commentQuery.trim() : "";
    if (!cq) {
      throw new Error("Provide a non-empty commentQuery");
    }
    if (subreddits.length === 0 && authors.length === 0) {
      throw new Error("commentQuery requires at least one subreddit or author");
    }
  } else {
    if (subreddits.length === 0 && authors.length === 0 && postIds.length === 0) {
      throw new Error("Provide at least one subreddit, author, or postId");
    }
  }

  const payload = {};
  if (subreddits.length > 0) payload.subreddits = subreddits;
  if (authors.length > 0) payload.authors = authors;
  if (postIds.length > 0) payload.postIds = postIds;

  if (args.authorHistory === true) payload.authorHistory = true;
  if (typeof args.searchQuery === "string" && args.searchQuery.trim()) {
    payload.searchQuery = args.searchQuery.trim();
  }
  if (typeof args.commentQuery === "string" && args.commentQuery.trim()) {
    payload.commentQuery = args.commentQuery.trim();
  }

  const sortOrder = args.sortOrder ?? "newest";
  if (!VALID_SORT_ORDERS.has(sortOrder)) {
    throw new Error("sortOrder must be one of newest, oldest, top");
  }
  payload.sortOrder = sortOrder;

  if (args.minScore !== undefined && args.minScore !== null) {
    const ms = Number(args.minScore);
    if (!Number.isInteger(ms) || ms < -1000000 || ms > 1000000) {
      throw new Error("minScore must be an integer between -1000000 and 1000000");
    }
    payload.minScore = ms;
  }

  if (typeof args.afterDate === "string" && args.afterDate.trim()) {
    payload.afterDate = args.afterDate.trim();
  }
  if (typeof args.beforeDate === "string" && args.beforeDate.trim()) {
    payload.beforeDate = args.beforeDate.trim();
  }

  const defaultMax = mode === "comments" ? 25 : mode === "threads" ? Math.max(postIds.length, 1) : 10;
  const maxPosts = args.maxPosts === undefined || args.maxPosts === null ? defaultMax : Number(args.maxPosts);
  if (!Number.isInteger(maxPosts) || maxPosts < 1 || maxPosts > MAX_POSTS_CAP) {
    throw new Error(`maxPosts must be an integer between 1 and ${MAX_POSTS_CAP}`);
  }
  payload.maxPosts = maxPosts;

  const includeComments = mode === "threads" ? args.includeComments !== false : Boolean(args.includeComments);
  payload.includeComments = includeComments;

  if (includeComments && args.maxCommentsPerPost !== undefined && args.maxCommentsPerPost !== null) {
    const mcp = Number(args.maxCommentsPerPost);
    if (!Number.isInteger(mcp) || mcp < 1 || mcp > MAX_COMMENTS_PER_POST) {
      throw new Error(`maxCommentsPerPost must be an integer between 1 and ${MAX_COMMENTS_PER_POST}`);
    }
    payload.maxCommentsPerPost = mcp;
  }

  return payload;
}

export function summarizeArchive(rows = []) {
  const posts = [];
  const comments = [];
  const authors = new Set();
  const subredditCounts = {};
  const flairCounts = {};
  const sourceCounts = {};
  let oldestIso = null;
  let newestIso = null;

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    if (row.type === "post") posts.push(row);
    else if (row.type === "comment") comments.push(row);

    if (row.author) authors.add(row.author);
    if (row.subreddit) subredditCounts[row.subreddit] = (subredditCounts[row.subreddit] || 0) + 1;
    if (row.link_flair_text) flairCounts[row.link_flair_text] = (flairCounts[row.link_flair_text] || 0) + 1;
    if (row.data_source) sourceCounts[row.data_source] = (sourceCounts[row.data_source] || 0) + 1;

    if (typeof row.created_iso === "string" && row.created_iso) {
      if (!oldestIso || row.created_iso < oldestIso) oldestIso = row.created_iso;
      if (!newestIso || row.created_iso > newestIso) newestIso = row.created_iso;
    }
  }

  const topScoredPosts = [...posts]
    .sort((a, b) => Number(b.score || 0) - Number(a.score || 0))
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      subreddit: p.subreddit,
      title: p.title || "",
      author: p.author || "",
      score: Number(p.score || 0),
      num_comments: Number(p.num_comments || 0),
      created_iso: p.created_iso || "",
      permalink: p.permalink || "",
    }));

  return {
    actorUrl: ACTOR_URL,
    totalRows: rows.length,
    postCount: posts.length,
    commentCount: comments.length,
    uniqueAuthorCount: authors.size,
    oldestCreatedIso: oldestIso,
    newestCreatedIso: newestIso,
    subreddits: subredditCounts,
    flairs: flairCounts,
    dataSources: sourceCounts,
    topScoredPosts,
  };
}

export async function runActorSync(args = {}, { token, fetchImpl = globalThis.fetch, mode = "search" } = {}) {
  const apiToken = (token || process.env.APIFY_TOKEN || "").trim();
  if (!apiToken) {
    throw new Error("APIFY_TOKEN environment variable is required. Create one at https://console.apify.com/settings/integrations");
  }

  const payload = buildActorInput(args, { mode });
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (args.maxTotalChargeUsd !== undefined && args.maxTotalChargeUsd !== null) {
    const cap = Number(args.maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }

  const url = `${APIFY_SYNC_URL}?${params.toString()}`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": `${SERVER_NAME}/${SERVER_VERSION}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 400);
    throw new Error(`Apify API returned HTTP ${res.status}: ${detail}`);
  }

  const items = await res.json();
  return Array.isArray(items) ? items : [];
}

export async function callTool(name, args, opts = {}) {
  if (name === "search_reddit_archive") {
    const items = await runActorSync(args, { ...opts, mode: "search" });
    return { actorUrl: ACTOR_URL, count: items.length, items };
  }
  if (name === "fetch_reddit_threads") {
    const items = await runActorSync(args, { ...opts, mode: "threads" });
    return { actorUrl: ACTOR_URL, count: items.length, items };
  }
  if (name === "search_reddit_comments") {
    const items = await runActorSync(args, { ...opts, mode: "comments" });
    return { actorUrl: ACTOR_URL, count: items.length, items };
  }
  if (name === "summarize_reddit_archive") {
    const items = await runActorSync(args, { ...opts, mode: "search" });
    return summarizeArchive(items);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleJsonRpc(msg, opts = {}) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
    };
  }

  const { id, method, params } = msg;
  if (method === "notifications/initialized") {
    return null;
  }
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      },
    };
  }
  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }
  if (method === "tools/call") {
    try {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};
      const data = await callTool(toolName, toolArgs, opts);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
        },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err?.message || String(err) }],
        },
      };
    }
  }
  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function startStdioServer(opts = {}) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
      );
      return;
    }
    const response = await handleJsonRpc(parsed, opts);
    if (response !== null) {
      process.stdout.write(JSON.stringify(response) + "\n");
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
