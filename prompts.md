# Example Prompts for Reddit Archive Scraper MCP

Use these prompts in Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, or ChatGPT once the MCP server is connected.

1. **Historical subreddit backfill:**
   "Use `search_reddit_archive` to fetch the 25 newest posts in r/Python between 2026-11-01 and 2026-12-01 with minScore 10, and summarize the recurring engineering topics."

2. **Thread deep dive with reply depth:**
   "Use `fetch_reddit_threads` on postIds `['1yn6brj', '1yn62uf']` with `includeComments: true` and `maxCommentsPerPost: 20`, and group top-level replies (`depth === 0`) separately from nested replies."

3. **Comment keyword research:**
   "Use `search_reddit_comments` to find archived comments mentioning `asyncio` inside `['Python']` between 2026-01-01 and 2026-06-01 with `minScore: 5` and `maxPosts: 30`."

4. **Author post and comment history:**
   "Use `search_reddit_archive` with `authors: ['spez']`, `authorHistory: true`, `maxPosts: 20`, and return a timeline of posts vs comments."

5. **Archive coverage and sentiment summary:**
   "Use `summarize_reddit_archive` on `subreddits: ['Python']`, `afterDate: '2026-12-01'`, `beforeDate: '2026-12-18'`, `maxPosts: 25`, `includeComments: true`, and report total posts, total comments, date span, top flairs, and highest-scored threads."
