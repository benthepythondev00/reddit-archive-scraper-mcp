# Reddit Archive Scraper MCP Wrapper Kit (MIT)

Reddit Archive Scraper MCP is an open-source, MIT-licensed Model Context Protocol (MCP) stdio wrapper and hosted MCP configuration kit for the [Reddit Archive Scraper](https://apify.com/benthepythondev/reddit-archive-scraper) Actor on Apify. It connects Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, and OpenAI Agents SDK to historical Reddit posts and comments by subreddit, author, post ID, keyword, and exact UTC date range (back to each subreddit's earliest archived post, such as r/Python from 2008-01-25) without a Reddit login, OAuth app, or Reddit API key.

- **Runtimes:** Zero-dependency Node.js (`>= 18`, `src/server.mjs`) and Python (`>= 3.10`, `python/reddit_archive_mcp.py`)
- **Apify Actor:** [benthepythondev/reddit-archive-scraper](https://apify.com/benthepythondev/reddit-archive-scraper) (Actor ID `Hgq5AXavQB5H6mg2Y`, 9/9 succeeded public runs in the last 30 days)
- **Hosted Apify MCP:** `https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper`
- **REST Endpoint:** `POST https://api.apify.com/v2/acts/benthepythondev~reddit-archive-scraper/run-sync-get-dataset-items?clean=true&format=json`
- **Companion templates:** [n8n and Make.com workflow templates](https://github.com/benthepythondev00/reddit-archive-scraper-n8n-make-templates)
- **License:** MIT (`LICENSE`)
- **Last verified:** 2026-12-24 (live Apify runs `n8Yjx58xdn93tYFfm` / dataset `vv9ljj2megoRaTcQT` with posts + comments via `arctic-shift-archive`, and `uD0e3cYeinFztzxZs` on build 1.0.90)

## Why use this instead of Pushshift or Reddit's Data API?

| Requirement | Reddit Data API / Pushshift | Reddit Archive Scraper on Apify |
|---|---|---|
| Historical depth | Reddit listings cap at ~1,000 items; anonymous `api.pushshift.io` returns HTTP 403 | Exact UTC date windows (`afterDate`/`beforeDate`) back to each subreddit's first archived post |
| Credentials and OAuth | Reddit OAuth app registration required; public Data API and RSS closing between Oct 2026 and Mar 2027 | Single `APIFY_TOKEN`, zero Reddit login, OAuth app, or cookies |
| Comment trees | Manual pagination and rate-limit handling | `includeComments: true` returns flat comment rows with `post_id`, `parent_id`, `link_id`, and `depth` |
| Keyword and author scoping | Fragmented endpoints across submissions and comments | Unified `subreddits`, `authors`, `postIds`, `searchQuery`, `commentQuery`, and `authorHistory` inputs |
| Output consistency | Raw API payloads and silent partial failures | Typed post and comment rows, composite `(type, id)` keys, `data_source` provenance, and spending caps |

This project is an independent open-source wrapper and is not affiliated with Reddit or Arctic Shift.

## What tools does this MCP server provide?

| Tool | Purpose | Key arguments |
|---|---|---|
| `search_reddit_archive` | Fetch historical Reddit posts (and optional comments) by subreddit, author, or post ID with UTC date and keyword filters | `subreddits`, `authors`, `postIds`, `searchQuery`, `afterDate`, `beforeDate`, `sortOrder`, `minScore`, `maxPosts`, `includeComments`, `maxTotalChargeUsd` |
| `fetch_reddit_threads` | Fetch specific posts by ID, `t3_` fullname, or reddit.com URL with full archived comment threads and reply depth | `postIds`, `includeComments` (default `true`), `maxCommentsPerPost`, `minScore`, `maxTotalChargeUsd` |
| `search_reddit_comments` | Search archived comment bodies by keyword inside specified subreddits or authors | `commentQuery`, `subreddits`, `authors`, `afterDate`, `beforeDate`, `minScore`, `maxPosts`, `maxTotalChargeUsd` |
| `summarize_reddit_archive` | Aggregate post count, comment count, unique authors, UTC date span, flairs, data sources, and highest-scored posts | `subreddits`, `authors`, `postIds`, `searchQuery`, `afterDate`, `beforeDate`, `maxPosts`, `includeComments`, `maxTotalChargeUsd` |

## Quick start (2 minutes)

1. Get your Apify API token from [Apify Console Integrations](https://console.apify.com/settings/integrations) and review the Actor on [Apify Store](https://apify.com/benthepythondev/reddit-archive-scraper).
2. Clone this repository (no `npm install` or `pip install` needed):

```bash
git clone https://github.com/benthepythondev00/reddit-archive-scraper-mcp.git
cd reddit-archive-scraper-mcp
```

3. Run the offline test suite to verify both runtimes:

```bash
node --test tests/test_wrapper.mjs
python3 -m unittest discover -s tests -p "test_*.py" -v
```

4. Add the server to your MCP client using the copy-paste configs below, or connect directly to the hosted Apify MCP endpoint without cloning.

## Copy-paste MCP client configs

Ready-to-use config files live in `configs/`.

### Claude Desktop (`configs/claude-desktop.json`)

```json
{
  "mcpServers": {
    "reddit-archive-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Code (`configs/claude-code.md`)

Local stdio wrapper:

```bash
claude mcp add reddit-archive-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/src/server.mjs"
```

Or hosted Apify MCP (Streamable HTTP, no local clone):

```bash
claude mcp add --transport http reddit-archive-scraper \
  "https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```

### Cursor (`configs/cursor.mcp.json`) and Windsurf (`configs/windsurf.mcp.json`)

```json
{
  "mcpServers": {
    "reddit-archive-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### VS Code (`configs/vscode.mcp.json`)

Copy `configs/vscode.mcp.json` into `.vscode/mcp.json`. VS Code prompts for `APIFY_TOKEN` securely instead of storing it in plaintext.

### Codex CLI (`configs/codex-cli.toml`)

```toml
[mcp_servers.reddit-archive-scraper]
command = "node"
args = ["/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/src/server.mjs"]

[mcp_servers.reddit-archive-scraper.env]
APIFY_TOKEN = "YOUR_APIFY_TOKEN"
```

### Python runtime alternative

Replace `"command": "node"` and `"src/server.mjs"` with `"command": "python3"` and `"python/reddit_archive_mcp.py"` in any config above. Both runtimes expose the exact same four MCP tools and JSON-RPC 2.0 interface.

### OpenAI Responses API and Agents SDK

- Hosted MCP JSON payload: `configs/chatgpt-responses-api.json`
- Python Agents SDK stdio script: `configs/openai-agents-sdk.py`
- Ready-to-run prompts: `prompts.md`

## Live sample output (verified 2026-12-24)

Captured from live Apify run `n8Yjx58xdn93tYFfm` (dataset `vv9ljj2megoRaTcQT`, `r/Python`, `data_source: "arctic-shift-archive"`). Full 4-row sample (2 posts and 2 comments) is committed in `examples/live-sample-archive.json`.

Excerpt showing one post row and its linked comment row:

```json
[
  {
    "type": "post",
    "id": "1yn6brj",
    "title": "cds2: a NumPy-based scientific computing library with replayable fit manifests",
    "author": "Emergency-Tutor-7",
    "subreddit": "Python",
    "score": 1,
    "num_comments": 1,
    "created_iso": "2026-12-17T16:07:42+00:00",
    "permalink": "https://www.reddit.com/r/Python/comments/1yn6brj/cds2_a_numpybased_scientific_computing_library/",
    "link_flair_text": "Showcase",
    "data_source": "arctic-shift-archive"
  },
  {
    "type": "comment",
    "id": "19u9lnubkcwrl",
    "post_id": "1yn6brj",
    "parent_id": "t3_1yn6brj",
    "depth": 0,
    "link_id": "t3_1yn6brj",
    "author": "AutoModerator",
    "subreddit": "Python",
    "score": 1,
    "created_iso": "2026-12-17T16:07:43+00:00",
    "data_source": "arctic-shift-archive"
  }
]
```

## Apify pay-per-event pricing

Verified from [Reddit Archive Scraper on Apify](https://apify.com/benthepythondev/reddit-archive-scraper) on 2026-12-24:

| Apify Plan | Per Saved Row (`apify-default-dataset-item`) | Per 1,000 Rows | Per Comment Thread (`comment-thread`, when `includeComments` returns comments) | Run Start (`apify-actor-start`) |
|---|---|---|---|---|
| Free | $0.003 | $3.00 | $0.005 | $0.00005 |
| Bronze | $0.0027 | $2.70 | $0.0045 | $0.000045 |
| Silver | $0.00255 | $2.55 | $0.00425 | $0.0000425 |
| Gold | $0.0024 | $2.40 | $0.004 | $0.00004 |
| Platinum | $0.00225 | $2.25 | $0.00375 | $0.0000375 |
| Diamond | $0.0021 | $2.10 | $0.0035 | $0.000035 |

Pass `maxTotalChargeUsd` to cap any MCP call. Leave `includeComments` off when you only need posts to avoid comment-thread and comment-row charges.

## Frequently asked questions

### Does this MCP server require a Reddit account, OAuth app, or Reddit API key?
No. Authentication uses only your Apify API token (`APIFY_TOKEN`). The Apify Actor queries public Reddit archives (Arctic Shift first, with PullPush fallback).

### Can I search all of Reddit by keyword without naming a subreddit or author?
No. The public archives refuse unscoped site-wide keyword queries. Always pass at least one entry in `subreddits`, `authors`, or `postIds`.

### How do I run scheduled backfills or export threads to Sheets, Slack, or Markdown?
Use the companion MIT-licensed [n8n and Make workflow templates](https://github.com/benthepythondev00/reddit-archive-scraper-n8n-make-templates), which include ready-to-import workflows for subreddit backfills, keyword monitors, and threaded Markdown exports.
