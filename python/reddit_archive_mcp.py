#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for Reddit Archive Scraper on Apify.

Actor URL: https://apify.com/benthepythondev/reddit-archive-scraper
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper
Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~reddit-archive-scraper/run-sync-get-dataset-items
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "reddit-archive-scraper-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~reddit-archive-scraper"
ACTOR_URL = "https://apify.com/benthepythondev/reddit-archive-scraper"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

MAX_SUBREDDITS = 50
MAX_AUTHORS = 50
MAX_POST_IDS = 5000
MAX_POSTS_CAP = 500000
MAX_COMMENTS_PER_POST = 10000
VALID_SORT_ORDERS = {"newest", "oldest", "top"}

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

TOOLS: list[dict[str, Any]] = [
    {
        "name": "search_reddit_archive",
        "description": (
            "Fetch historical Reddit posts (and optional comments) by subreddit, author, or post ID with exact "
            "UTC date range, keyword, score, and sort filters via benthepythondev/reddit-archive-scraper on Apify."
        ),
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "subreddits": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_SUBREDDITS},
                "authors": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_AUTHORS},
                "postIds": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_POST_IDS},
                "authorHistory": {"type": "boolean", "default": False},
                "searchQuery": {"type": "string"},
                "sortOrder": {"type": "string", "enum": ["newest", "oldest", "top"], "default": "newest"},
                "minScore": {"type": "integer", "minimum": -1000000, "maximum": 1000000},
                "afterDate": {"type": "string"},
                "beforeDate": {"type": "string"},
                "maxPosts": {"type": "integer", "minimum": 1, "maximum": MAX_POSTS_CAP, "default": 10},
                "includeComments": {"type": "boolean", "default": False},
                "maxCommentsPerPost": {"type": "integer", "minimum": 1, "maximum": MAX_COMMENTS_PER_POST},
                "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "fetch_reddit_threads",
        "description": (
            "Fetch specific historical Reddit posts by post ID, t3_ fullname, or reddit.com URL along with "
            "their archived comment threads and reply depth."
        ),
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "required": ["postIds"],
            "properties": {
                "postIds": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": MAX_POST_IDS},
                "includeComments": {"type": "boolean", "default": True},
                "maxCommentsPerPost": {"type": "integer", "minimum": 1, "maximum": MAX_COMMENTS_PER_POST},
                "minScore": {"type": "integer", "minimum": -1000000, "maximum": 1000000},
                "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "search_reddit_comments",
        "description": (
            "Search archived Reddit comment bodies by keyword inside one or more subreddits or authors "
            "for a UTC date window. Returns flat comment rows (type: 'comment')."
        ),
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "required": ["commentQuery"],
            "properties": {
                "commentQuery": {"type": "string", "minLength": 1},
                "subreddits": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_SUBREDDITS},
                "authors": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_AUTHORS},
                "afterDate": {"type": "string"},
                "beforeDate": {"type": "string"},
                "sortOrder": {"type": "string", "enum": ["newest", "oldest", "top"], "default": "newest"},
                "minScore": {"type": "integer", "minimum": -1000000, "maximum": 1000000},
                "maxPosts": {"type": "integer", "minimum": 1, "maximum": MAX_POSTS_CAP, "default": 25},
                "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "summarize_reddit_archive",
        "description": (
            "Fetch historical Reddit posts (and optional comments) and return an aggregated summary: "
            "total posts, total comments, unique authors, UTC date span, top subreddits, top flairs, "
            "archive data sources, and highest-scored posts."
        ),
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "subreddits": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_SUBREDDITS},
                "authors": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_AUTHORS},
                "postIds": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_POST_IDS},
                "searchQuery": {"type": "string"},
                "sortOrder": {"type": "string", "enum": ["newest", "oldest", "top"], "default": "newest"},
                "minScore": {"type": "integer", "minimum": -1000000, "maximum": 1000000},
                "afterDate": {"type": "string"},
                "beforeDate": {"type": "string"},
                "maxPosts": {"type": "integer", "minimum": 1, "maximum": MAX_POSTS_CAP, "default": 20},
                "includeComments": {"type": "boolean", "default": False},
                "maxCommentsPerPost": {"type": "integer", "minimum": 1, "maximum": MAX_COMMENTS_PER_POST},
                "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
            },
            "additionalProperties": False,
        },
    },
]


def _clean_string_list(value: Any, field_name: str, max_len: int, strip_prefix: str | None = None) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError(f"{field_name} must be a list of strings")
    items: list[str] = []
    for raw in value:
        if raw is None:
            continue
        s = str(raw).strip()
        if not s:
            continue
        if strip_prefix and s.lower().startswith(strip_prefix):
            s = s[len(strip_prefix) :]
        if s:
            items.append(s)
    if len(items) > max_len:
        raise ValueError(f"{field_name} supports at most {max_len} entries per run")
    return items


def build_actor_input(args: dict[str, Any] | None = None, *, mode: str = "search") -> dict[str, Any]:
    args = args or {}
    subreddits = _clean_string_list(args.get("subreddits"), "subreddits", MAX_SUBREDDITS, "r/")
    authors = _clean_string_list(args.get("authors"), "authors", MAX_AUTHORS, "u/")
    post_ids = _clean_string_list(args.get("postIds"), "postIds", MAX_POST_IDS)

    if mode == "threads":
        if not post_ids:
            raise ValueError("Provide at least one entry in postIds")
    elif mode == "comments":
        cq = str(args.get("commentQuery") or "").strip()
        if not cq:
            raise ValueError("Provide a non-empty commentQuery")
        if not subreddits and not authors:
            raise ValueError("commentQuery requires at least one subreddit or author")
    else:
        if not subreddits and not authors and not post_ids:
            raise ValueError("Provide at least one subreddit, author, or postId")

    payload: dict[str, Any] = {}
    if subreddits:
        payload["subreddits"] = subreddits
    if authors:
        payload["authors"] = authors
    if post_ids:
        payload["postIds"] = post_ids

    if args.get("authorHistory") is True:
        payload["authorHistory"] = True
    if isinstance(args.get("searchQuery"), str) and args["searchQuery"].strip():
        payload["searchQuery"] = args["searchQuery"].strip()
    if isinstance(args.get("commentQuery"), str) and args["commentQuery"].strip():
        payload["commentQuery"] = args["commentQuery"].strip()

    sort_order = args.get("sortOrder") or "newest"
    if sort_order not in VALID_SORT_ORDERS:
        raise ValueError("sortOrder must be one of newest, oldest, top")
    payload["sortOrder"] = sort_order

    if args.get("minScore") is not None:
        ms = args["minScore"]
        if isinstance(ms, bool) or not isinstance(ms, int) or ms < -1000000 or ms > 1000000:
            raise ValueError("minScore must be an integer between -1000000 and 1000000")
        payload["minScore"] = ms

    if isinstance(args.get("afterDate"), str) and args["afterDate"].strip():
        payload["afterDate"] = args["afterDate"].strip()
    if isinstance(args.get("beforeDate"), str) and args["beforeDate"].strip():
        payload["beforeDate"] = args["beforeDate"].strip()

    default_max = 25 if mode == "comments" else (max(len(post_ids), 1) if mode == "threads" else 10)
    raw_max = args.get("maxPosts")
    max_posts = default_max if raw_max is None else raw_max
    if isinstance(max_posts, bool) or not isinstance(max_posts, int) or max_posts < 1 or max_posts > MAX_POSTS_CAP:
        raise ValueError(f"maxPosts must be an integer between 1 and {MAX_POSTS_CAP}")
    payload["maxPosts"] = max_posts

    include_comments = (args.get("includeComments") is not False) if mode == "threads" else bool(args.get("includeComments"))
    payload["includeComments"] = include_comments

    if include_comments and args.get("maxCommentsPerPost") is not None:
        mcp = args["maxCommentsPerPost"]
        if isinstance(mcp, bool) or not isinstance(mcp, int) or mcp < 1 or mcp > MAX_COMMENTS_PER_POST:
            raise ValueError(f"maxCommentsPerPost must be an integer between 1 and {MAX_COMMENTS_PER_POST}")
        payload["maxCommentsPerPost"] = mcp

    return payload


def summarize_archive(rows: list[dict[str, Any]]) -> dict[str, Any]:
    posts: list[dict[str, Any]] = []
    comments: list[dict[str, Any]] = []
    authors: set[str] = set()
    subreddit_counts: dict[str, int] = {}
    flair_counts: dict[str, int] = {}
    source_counts: dict[str, int] = {}
    oldest_iso: str | None = None
    newest_iso: str | None = None

    for row in rows:
        if not isinstance(row, dict):
            continue
        if row.get("type") == "post":
            posts.append(row)
        elif row.get("type") == "comment":
            comments.append(row)

        if row.get("author"):
            authors.add(str(row["author"]))
        if row.get("subreddit"):
            sr = str(row["subreddit"])
            subreddit_counts[sr] = subreddit_counts.get(sr, 0) + 1
        if row.get("link_flair_text"):
            fl = str(row["link_flair_text"])
            flair_counts[fl] = flair_counts.get(fl, 0) + 1
        if row.get("data_source"):
            ds = str(row["data_source"])
            source_counts[ds] = source_counts.get(ds, 0) + 1

        iso = row.get("created_iso")
        if isinstance(iso, str) and iso:
            if oldest_iso is None or iso < oldest_iso:
                oldest_iso = iso
            if newest_iso is None or iso > newest_iso:
                newest_iso = iso

    top_scored = sorted(posts, key=lambda p: int(p.get("score") or 0), reverse=True)[:5]
    return {
        "actorUrl": ACTOR_URL,
        "totalRows": len(rows),
        "postCount": len(posts),
        "commentCount": len(comments),
        "uniqueAuthorCount": len(authors),
        "oldestCreatedIso": oldest_iso,
        "newestCreatedIso": newest_iso,
        "subreddits": subreddit_counts,
        "flairs": flair_counts,
        "dataSources": source_counts,
        "topScoredPosts": [
            {
                "id": p.get("id"),
                "subreddit": p.get("subreddit"),
                "title": p.get("title") or "",
                "author": p.get("author") or "",
                "score": int(p.get("score") or 0),
                "num_comments": int(p.get("num_comments") or 0),
                "created_iso": p.get("created_iso") or "",
                "permalink": p.get("permalink") or "",
            }
            for p in top_scored
        ],
    }


def _default_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            return resp.status, resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8", errors="replace")


def run_actor_sync(
    args: dict[str, Any],
    *,
    token: str | None = None,
    post_fn: Callable[[str, dict[str, str], bytes], tuple[int, str]] = _default_post,
    mode: str = "search",
) -> list[dict[str, Any]]:
    api_token = (token or os.environ.get("APIFY_TOKEN") or "").strip()
    if not api_token:
        raise ValueError("APIFY_TOKEN environment variable is required. Create one at https://console.apify.com/settings/integrations")

    payload = build_actor_input(args, mode=mode)
    params: dict[str, str] = {"clean": "true", "format": "json"}
    if args.get("maxTotalChargeUsd") is not None:
        cap = float(args["maxTotalChargeUsd"])
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)

    url = f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"
    headers = {
        "Authorization": f"Bearer {api_token}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": f"{SERVER_NAME}/{SERVER_VERSION}",
    }
    status, text = post_fn(url, headers, json.dumps(payload).encode("utf-8"))
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API returned HTTP {status}: {text[:400]}")
    data = json.loads(text)
    return data if isinstance(data, list) else []


def call_tool(
    name: str,
    args: dict[str, Any],
    *,
    token: str | None = None,
    post_fn: Callable[[str, dict[str, str], bytes], tuple[int, str]] = _default_post,
) -> dict[str, Any]:
    if name == "search_reddit_archive":
        items = run_actor_sync(args, token=token, post_fn=post_fn, mode="search")
        return {"actorUrl": ACTOR_URL, "count": len(items), "items": items}
    if name == "fetch_reddit_threads":
        items = run_actor_sync(args, token=token, post_fn=post_fn, mode="threads")
        return {"actorUrl": ACTOR_URL, "count": len(items), "items": items}
    if name == "search_reddit_comments":
        items = run_actor_sync(args, token=token, post_fn=post_fn, mode="comments")
        return {"actorUrl": ACTOR_URL, "count": len(items), "items": items}
    if name == "summarize_reddit_archive":
        items = run_actor_sync(args, token=token, post_fn=post_fn, mode="search")
        return summarize_archive(items)
    raise ValueError(f"Unknown tool: {name}")


def handle_json_rpc(
    msg: Any,
    *,
    token: str | None = None,
    post_fn: Callable[[str, dict[str, str], bytes], tuple[int, str]] = _default_post,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0":
        return {
            "jsonrpc": "2.0",
            "id": msg.get("id") if isinstance(msg, dict) else None,
            "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"},
        }
    req_id = msg.get("id")
    method = msg.get("method")
    params = msg.get("params") or {}

    if method == "notifications/initialized":
        return None
    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
            },
        }
    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
    if method == "tools/call":
        try:
            data = call_tool(params.get("name", ""), params.get("arguments") or {}, token=token, post_fn=post_fn)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(data, indent=2)}],
                    "structuredContent": data,
                },
            }
        except Exception as exc:
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "isError": True,
                    "content": [{"type": "text", "text": str(exc)}],
                },
            }
    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


def main() -> int:
    for line in sys.stdin:
        trimmed = line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(
                json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n"
            )
            sys.stdout.flush()
            continue
        resp = handle_json_rpc(parsed)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
