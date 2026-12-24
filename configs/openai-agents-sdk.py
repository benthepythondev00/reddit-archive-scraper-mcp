"""Connect OpenAI Agents SDK to the local MIT Reddit Archive Scraper MCP server."""
from __future__ import annotations

import asyncio
import os
import pathlib

from agents import Agent, Runner
from agents.mcp import MCPServerStdio

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]


async def main() -> None:
    token = os.environ.get("APIFY_TOKEN", "").strip()
    if not token:
        raise RuntimeError("Set APIFY_TOKEN in your environment first.")

    async with MCPServerStdio(
        name="reddit-archive-scraper",
        params={
            "command": "node",
            "args": [str(REPO_ROOT / "src" / "server.mjs")],
            "env": {"APIFY_TOKEN": token},
        },
    ) as server:
        agent = Agent(
            name="Reddit Archive Analyst",
            instructions=(
                "Use the Reddit Archive Scraper MCP tools to search historical Reddit posts and comments "
                "by subreddit, author, post ID, keyword, and exact UTC date range."
            ),
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Summarize archived r/Python posts from 2026-12-01 to 2026-12-18 (maxPosts=5, includeComments=true).",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
