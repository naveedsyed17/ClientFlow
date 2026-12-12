import json
import socket
import threading
import time

import anyio
import httpx
import httpx2
import uvicorn
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from app.main import app


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _start_live_server(port: int):
    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    deadline = time.time() + 10.0
    while time.time() < deadline:
        try:
            r = httpx.get(f"http://127.0.0.1:{port}/health", timeout=0.5)
            if r.status_code == 200:
                return server, thread
        except Exception:
            time.sleep(0.1)
    raise RuntimeError("Live test server failed to start within 10 seconds")


def _extract_json(call_result) -> dict:
    assert not call_result.is_error, f"MCP tool returned error: {call_result.content}"
    if call_result.structured_content is not None:
        return call_result.structured_content
    text = "".join(
        block.text for block in call_result.content if getattr(block, "type", None) == "text"
    )
    return json.loads(text)


def test_end_to_end_mcp_workflow_over_streamable_http():
    port = _find_free_port()
    server, thread = _start_live_server(port)
    base_url = f"http://127.0.0.1:{port}"

    try:
        # 1. Register two isolated organizations via REST
        reg_a = httpx.post(
            f"{base_url}/api/auth/register",
            json={
                "name": "Agency Owner A",
                "email": "mcp_owner_a@agency.example.com",
                "password": "Password123!",
                "organization_name": "MCP Agency Alpha",
            },
        )
        assert reg_a.status_code == 201, reg_a.text
        data_a = reg_a.json()
        jwt_a = data_a["access_token"]
        mcp_token_a = data_a["user"]["organization"]["mcp_token"]

        reg_b = httpx.post(
            f"{base_url}/api/auth/register",
            json={
                "name": "Agency Owner B",
                "email": "mcp_owner_b@agency.example.com",
                "password": "Password123!",
                "organization_name": "MCP Agency Beta",
            },
        )
        assert reg_b.status_code == 201
        mcp_token_b = reg_b.json()["user"]["organization"]["mcp_token"]

        # 2. Verify unauthenticated & invalid token requests to /mcp are rejected with 401
        unauth = httpx.post(f"{base_url}/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
        assert unauth.status_code == 401

        bad_tok = httpx.post(
            f"{base_url}/mcp",
            headers={"Authorization": "Bearer cf_mcp_invalid_token"},
            json={"jsonrpc": "2.0", "id": 1, "method": "initialize"},
        )
        assert bad_tok.status_code == 401

        # 3. Run the official MCP client SDK over Streamable HTTP for the full Section 8 workflow
        async def run_mcp_scenario():
            async with httpx2.AsyncClient(
                headers={"Authorization": f"Bearer {mcp_token_a}"}
            ) as http_client:
                async with streamable_http_client(
                    f"{base_url}/mcp", http_client=http_client
                ) as (read_stream, write_stream):
                    async with ClientSession(read_stream, write_stream) as session:
                        await session.initialize()

                        tools_resp = await session.list_tools()
                        tool_names = {t.name for t in tools_resp.tools}
                        required_tools = {
                            "create_client",
                            "list_clients",
                            "create_workspace",
                            "add_task",
                            "update_task",
                            "list_tasks",
                            "add_document_request",
                            "update_workspace",
                            "publish_workspace",
                            "get_workspace",
                        }
                        assert required_tools.issubset(tool_names), f"Missing tools: {required_tools - tool_names}"

                        # Create client: ABC Technologies / Rahul Sharma
                        c_res = _extract_json(
                            await session.call_tool(
                                "create_client",
                                {
                                    "name": "Rahul Sharma",
                                    "email": "rahul@example.com",
                                    "company": "ABC Technologies",
                                },
                            )
                        )
                        client_id = c_res["client"]["id"]
                        assert c_res["client"]["company"] == "ABC Technologies"

                        # List clients
                        lc_res = _extract_json(await session.call_tool("list_clients", {}))
                        assert any(c["id"] == client_id for c in lc_res["clients"])

                        # Create workspace with 10-day deadline
                        ws_res = _extract_json(
                            await session.call_tool(
                                "create_workspace",
                                {
                                    "client_id": client_id,
                                    "workspace_name": "ABC Technologies - New Client Onboarding",
                                    "description": "Complete client onboarding workflow for ABC Technologies.",
                                    "start_date": "2026-12-12",
                                    "deadline": "2026-12-22",
                                },
                            )
                        )
                        workspace_id = ws_res["workspace"]["id"]

                        # Add all 5 tasks
                        task_titles = [
                            "Collect company registration documents.",
                            "Collect brand guidelines.",
                            "Gather project requirements.",
                            "Schedule the kickoff meeting.",
                            "Assign the development team.",
                        ]
                        created_task_ids = []
                        for title in task_titles:
                            t_res = _extract_json(
                                await session.call_tool(
                                    "add_task",
                                    {
                                        "workspace_id": workspace_id,
                                        "task_name": title,
                                        "description": f"Onboarding step: {title}",
                                        "priority": "High",
                                        "deadline": "2026-12-20",
                                    },
                                )
                            )
                            created_task_ids.append(t_res["task"]["id"])

                        # Update first task via MCP
                        u_task = _extract_json(
                            await session.call_tool(
                                "update_task",
                                {
                                    "task_id": created_task_ids[0],
                                    "status": "In Progress",
                                },
                            )
                        )
                        assert u_task["task"]["status"] == "In Progress"

                        # List tasks
                        lt_res = _extract_json(
                            await session.call_tool("list_tasks", {"workspace_id": workspace_id})
                        )
                        assert len(lt_res["tasks"]) == 5

                        # Add both document requests
                        for doc_name, desc in [
                            ("Company Registration", "Official company registration certificate"),
                            ("Brand Guidelines", "Logos, typography, and color palette"),
                        ]:
                            d_res = _extract_json(
                                await session.call_tool(
                                    "add_document_request",
                                    {
                                        "workspace_id": workspace_id,
                                        "document_name": doc_name,
                                        "description": desc,
                                    },
                                )
                            )
                            assert d_res["document_request"]["document_name"] == doc_name

                        # Update workspace description via MCP
                        await session.call_tool(
                            "update_workspace",
                            {
                                "workspace_id": workspace_id,
                                "description": "Updated onboarding scope for ABC Technologies.",
                            },
                        )

                        # Publish workspace via MCP
                        pub_res = _extract_json(
                            await session.call_tool(
                                "publish_workspace", {"workspace_id": workspace_id}
                            )
                        )
                        assert pub_res["is_published"] is True
                        public_token = pub_res["public_token"]

                        # Get complete workspace details
                        gw_res = _extract_json(
                            await session.call_tool(
                                "get_workspace", {"workspace_id": workspace_id}
                            )
                        )
                        assert len(gw_res["workspace"]["tasks"]) == 5
                        assert len(gw_res["workspace"]["document_requests"]) == 2

                        return workspace_id, created_task_ids[0], public_token

        workspace_id, first_task_id, public_token = anyio.run(run_mcp_scenario)

        # 4. Verify Org B cannot access Org A's workspace via tokenized MCP URL (/mcp/t/<token>)
        async def verify_mcp_isolation_via_tokenized_url():
            async with httpx2.AsyncClient() as http_client:
                async with streamable_http_client(
                    f"{base_url}/mcp/t/{mcp_token_b}", http_client=http_client
                ) as (read_stream, write_stream):
                    async with ClientSession(read_stream, write_stream) as session:
                        await session.initialize()
                        res = await session.call_tool(
                            "get_workspace", {"workspace_id": workspace_id}
                        )
                        assert res.is_error is True

        anyio.run(verify_mcp_isolation_via_tokenized_url)

        # 5. User opens ClientFlow REST API (Dashboard) and sees MCP-created records, edits a task
        ws_list = httpx.get(
            f"{base_url}/api/workspaces",
            headers={"Authorization": f"Bearer {jwt_a}"},
        )
        assert ws_list.status_code == 200
        assert any(w["id"] == workspace_id for w in ws_list.json())

        edit_task = httpx.patch(
            f"{base_url}/api/tasks/{first_task_id}",
            headers={"Authorization": f"Bearer {jwt_a}"},
            json={"status": "Completed", "deadline": "2026-12-18"},
        )
        assert edit_task.status_code == 200

        # 6. Public client portal reflects the updated task status, deadline, and 20% progress (1/5)
        portal = httpx.get(f"{base_url}/api/portal/{public_token}")
        assert portal.status_code == 200
        portal_data = portal.json()
        assert portal_data["client_company"] == "ABC Technologies"
        assert portal_data["client_contact_name"] == "Rahul Sharma"
        assert portal_data["progress_percentage"] == 20
        assert portal_data["completed_tasks"] == 1
        assert portal_data["total_tasks"] == 5
        assert len(portal_data["document_requests"]) == 2
        updated_t = next(t for t in portal_data["tasks"] if t["id"] == first_task_id)
        assert updated_t["status"] == "Completed"
        assert updated_t["deadline"] == "2026-12-18"
    finally:
        server.should_exit = True
        thread.join(timeout=5)
