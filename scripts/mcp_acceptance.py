"""Read Pathway with an external MCP client. OAuth tokens stay in process memory.

Install the official Python MCP SDK 1.x. Run python scripts/mcp_acceptance.py
APP_UUID ISSUE_KEY. Open the printed localhost URL to authorize your site.
Pass --repeat to wait for another observation before the second read.
"""

import argparse
import asyncio
import json
from time import perf_counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, parse_qsl, urlencode, urlparse
from uuid import UUID

from mcp import ClientSession
from mcp.client.auth import OAuthClientProvider
from mcp.client.streamable_http import streamablehttp_client
from mcp.shared.auth import OAuthClientMetadata

READ_SCOPES = "read:me read:account offline_access read:jira-work read:page:confluence"


class Memory:
    tokens = None
    client = None

    async def get_tokens(self):
        return self.tokens

    async def set_tokens(self, tokens):
        self.tokens = tokens

    async def get_client_info(self):
        return self.client

    async def set_client_info(self, client):
        self.client = client


async def main(args):
    endpoint = f"https://mcp.atlassian.com/forge/{UUID(args.app)}"
    loop = asyncio.get_running_loop()
    callback = loop.create_future()
    authorization = None

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            uri = urlparse(self.path)
            if uri.path == "/start" and authorization:
                self.send_response(302)
                self.send_header("Location", authorization)
                self.end_headers()
            elif uri.path == "/callback" and not callback.done():
                query = parse_qs(uri.query)
                if not query.get("code"):
                    self.send_error(400)
                    return
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.end_headers()
                self.wfile.write(
                    b"Pathway acceptance client connected. Return to Jira."
                )
                loop.call_soon_threadsafe(
                    callback.set_result,
                    (query["code"][0], query.get("state", [None])[0]),
                )
            else:
                self.send_error(404)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        local = f"http://localhost:{server.server_port}"
        Thread(target=server.serve_forever, daemon=True).start()

        async def redirect(url):
            nonlocal authorization
            request = urlparse(url)
            query = dict(parse_qsl(request.query))
            query["scope"] = READ_SCOPES
            authorization = request._replace(query=urlencode(query)).geturl()
            print(
                "Authorize this session in your browser at",
                local + "/start",
                flush=True,
            )

        async def receive():
            return await asyncio.wait_for(callback, 480)

        auth = OAuthClientProvider(
            endpoint,
            OAuthClientMetadata(
                client_name="Pathway verification acceptance",
                redirect_uris=[local + "/callback"],
                grant_types=["authorization_code", "refresh_token"],
                response_types=["code"],
                token_endpoint_auth_method="none",
                scope=READ_SCOPES,
            ),
            Memory(),
            redirect,
            receive,
        )
        async with streamablehttp_client(endpoint, auth=auth) as (reader, writer, _):
            async with ClientSession(reader, writer) as client:
                await client.initialize()
                tools = (await client.list_tools()).tools
                print("Available tools:", [t.name for t in tools], flush=True)
                tool = next(
                    t
                    for t in tools
                    if "issueKey" in t.inputSchema.get("properties", {})
                )
                for i in range(2 if args.repeat else 1):
                    if i:
                        await asyncio.to_thread(
                            input,
                            "Update source or evidence, then press Enter for the second read. ",
                        )
                    inputs = {"issueKey": args.issue}
                    if "cloudId" in tool.inputSchema.get("properties", {}):
                        if not args.cloud:
                            raise ValueError(
                                "Pass --cloud with the selected Atlassian site ID."
                            )
                        inputs["cloudId"] = args.cloud
                    start = perf_counter()
                    reply = await client.call_tool(tool.name, inputs)
                    print(
                        "Tool response time: %.0f ms"
                        % ((perf_counter() - start) * 1000),
                        flush=True,
                    )
                    print(
                        json.dumps(
                            [b.text for b in reply.content if b.type == "text"],
                            ensure_ascii=True,
                        ),
                        flush=True,
                    )
                    if reply.isError:
                        raise RuntimeError("The remote tool reported an error.")
                if args.missing:
                    unavailable = await client.call_tool(
                        tool.name, {**inputs, "issueKey": args.missing}
                    )
                    if not unavailable.isError:
                        raise RuntimeError(
                            "Expected a denial for the supplied missing work item."
                        )
                    print(
                        "Missing work item was rejected by the remote tool.", flush=True
                    )
        server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("app")
    parser.add_argument("issue")
    parser.add_argument("--cloud")
    parser.add_argument("--repeat", action="store_true")
    parser.add_argument(
        "--missing", help="Optional nonexistent Jira key to check failure handling"
    )
    asyncio.run(main(parser.parse_args()))
