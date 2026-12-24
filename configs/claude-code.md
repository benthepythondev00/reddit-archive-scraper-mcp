# Claude Code Setup

## Option 1: Local MIT stdio server (Node.js, zero dependencies)

```bash
claude mcp add reddit-archive-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/src/server.mjs"
```

## Option 2: Local MIT stdio server (Python 3.10+, zero dependencies)

```bash
claude mcp add reddit-archive-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- python3 "/ABSOLUTE/PATH/TO/reddit-archive-scraper-mcp/python/reddit_archive_mcp.py"
```

## Option 3: Hosted Apify MCP (Streamable HTTP, no local clone)

```bash
claude mcp add --transport http reddit-archive-scraper \
  "https://mcp.apify.com/?actors=benthepythondev/reddit-archive-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```

Verify the connection inside Claude Code with `/mcp`.
