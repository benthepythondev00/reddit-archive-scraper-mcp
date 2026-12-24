import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import reddit_archive_mcp as mcp  # noqa: E402


class TestRedditArchiveMcpPython(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample_rows = json.loads(
            (REPO_ROOT / "examples" / "live-sample-archive.json").read_text(encoding="utf-8")
        )

    def test_handshake_and_tools_list(self) -> None:
        init = mcp.handle_json_rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["protocolVersion"], mcp.PROTOCOL_VERSION)
        self.assertEqual(init["result"]["serverInfo"]["name"], mcp.SERVER_NAME)

        listed = mcp.handle_json_rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        names = [t["name"] for t in listed["result"]["tools"]]
        self.assertEqual(
            names,
            [
                "search_reddit_archive",
                "fetch_reddit_threads",
                "search_reddit_comments",
                "summarize_reddit_archive",
            ],
        )

    def test_input_validation_and_prefix_stripping(self) -> None:
        payload = mcp.build_actor_input(
            {
                "subreddits": ["r/Python"],
                "authors": ["u/spez"],
                "sortOrder": "top",
                "maxPosts": 15,
                "includeComments": True,
                "maxCommentsPerPost": 10,
            }
        )
        self.assertEqual(payload["subreddits"], ["Python"])
        self.assertEqual(payload["authors"], ["spez"])
        self.assertEqual(payload["sortOrder"], "top")
        self.assertEqual(payload["maxCommentsPerPost"], 10)

        with self.assertRaises(ValueError):
            mcp.build_actor_input({})
        with self.assertRaises(ValueError):
            mcp.build_actor_input({"commentQuery": "test"}, mode="comments")
        with self.assertRaises(ValueError):
            mcp.build_actor_input({}, mode="threads")

    def test_summarize_and_tool_call(self) -> None:
        seen = {}

        def fake_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
            seen["url"] = url
            seen["auth"] = headers["Authorization"]
            seen["body"] = json.loads(body.decode("utf-8"))
            return 200, json.dumps(self.sample_rows)

        resp = mcp.handle_json_rpc(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "summarize_reddit_archive",
                    "arguments": {
                        "subreddits": ["Python"],
                        "afterDate": "2026-12-01",
                        "beforeDate": "2026-12-18",
                        "maxPosts": 5,
                        "includeComments": True,
                        "maxTotalChargeUsd": 0.25,
                    },
                },
            },
            token="apify_test_token",
            post_fn=fake_post,
        )
        self.assertNotIn("isError", resp["result"])
        self.assertEqual(seen["auth"], "Bearer apify_test_token")
        self.assertIn("maxTotalChargeUsd=0.25", seen["url"])
        sc = resp["result"]["structuredContent"]
        self.assertEqual(sc["totalRows"], 4)
        self.assertEqual(sc["postCount"], 2)
        self.assertEqual(sc["commentCount"], 2)
        self.assertEqual(sc["dataSources"]["arctic-shift-archive"], 4)

    def test_metadata_files_valid(self) -> None:
        server = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server["name"], "io.github.benthepythondev00/reddit-archive-scraper")
        self.assertEqual(server["websiteUrl"], mcp.ACTOR_URL)

        glama = json.loads((REPO_ROOT / "glama.json").read_text(encoding="utf-8"))
        self.assertIn("benthepythondev00", glama["maintainers"])

        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")


if __name__ == "__main__":
    unittest.main()
