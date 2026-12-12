def _register_org(client, *, name: str, email: str, org_name: str, password: str = "StrongPass123!"):
    res = client.post(
        "/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": password,
            "organization_name": org_name,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_auth_and_organization_isolation(client):
    org_a = _register_org(
        client,
        name="Alice",
        email="alice@orga.example.com",
        org_name="Org Alpha",
    )
    org_b = _register_org(
        client,
        name="Bob",
        email="bob@orgb.example.com",
        org_name="Org Beta",
    )

    headers_a = {"Authorization": f"Bearer {org_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {org_b['access_token']}"}

    # Login check
    login_res = client.post(
        "/api/auth/login",
        json={"email": "alice@orga.example.com", "password": "StrongPass123!"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["organization"]["name"] == "Org Alpha"

    # Bad password check
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@orga.example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Org A creates a client & workspace & task & doc
    c_res = client.post(
        "/api/clients",
        headers=headers_a,
        json={
            "name": "Priya Nair",
            "email": "priya@clienta.com",
            "company": "Client A Corp",
            "phone": "+91-90000-00001",
            "description": "Enterprise client",
        },
    )
    assert c_res.status_code == 201
    client_a_id = c_res.json()["id"]

    ws_res = client.post(
        "/api/workspaces",
        headers=headers_a,
        json={
            "client_id": client_a_id,
            "name": "Client A Onboarding",
            "description": "Phase 1 onboarding",
            "start_date": "2026-12-12",
            "deadline": "2026-12-22",
            "internal_notes": "CONFIDENTIAL INTERNAL NOTE DO NOT EXPOSE",
            "client_welcome_message": "Welcome Client A Corp!",
        },
    )
    assert ws_res.status_code == 201
    ws_id = ws_res.json()["id"]
    public_token = ws_res.json()["public_token"]

    # Org B MUST NOT see or access Org A's client or workspace
    assert client.get("/api/clients", headers=headers_b).json() == []
    assert client.get(f"/api/clients/{client_a_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/workspaces/{ws_id}", headers=headers_b).status_code == 404
    assert (
        client.patch(
            f"/api/workspaces/{ws_id}",
            headers=headers_b,
            json={"name": "Hijacked"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/clients/{client_a_id}", headers=headers_b).status_code == 404

    # Unpublished portal returns 404
    assert client.get(f"/api/portal/{public_token}").status_code == 404

    # Org A creates team member, tasks, and document requests
    tm_res = client.post(
        "/api/team",
        headers=headers_a,
        json={"name": "Dev One", "email": "dev1@orga.example.com", "role": "Engineer"},
    )
    assert tm_res.status_code == 201
    member_id = tm_res.json()["id"]

    t1 = client.post(
        "/api/tasks",
        headers=headers_a,
        json={
            "workspace_id": ws_id,
            "title": "Task 1",
            "priority": "High",
            "assigned_to": member_id,
            "deadline": "2026-12-15",
        },
    )
    assert t1.status_code == 201
    t1_id = t1.json()["id"]

    t2 = client.post(
        "/api/tasks",
        headers=headers_a,
        json={"workspace_id": ws_id, "title": "Task 2", "priority": "Low"},
    )
    assert t2.status_code == 201

    doc = client.post(
        "/api/documents",
        headers=headers_a,
        json={
            "workspace_id": ws_id,
            "document_name": "Tax ID",
            "description": "Upload PAN/GST",
        },
    )
    assert doc.status_code == 201

    # Complete Task 1 -> progress should be 50%
    upd = client.patch(f"/api/tasks/{t1_id}", headers=headers_a, json={"status": "Completed"})
    assert upd.status_code == 200

    ws_detail = client.get(f"/api/workspaces/{ws_id}", headers=headers_a).json()
    assert ws_detail["progress_percentage"] == 50
    assert ws_detail["completed_tasks"] == 1
    assert ws_detail["total_tasks"] == 2

    # Publish portal and verify client-safe data only
    pub = client.post(f"/api/workspaces/{ws_id}/publish", headers=headers_a)
    assert pub.status_code == 200
    assert pub.json()["is_published"] is True

    portal_res = client.get(f"/api/portal/{public_token}")
    assert portal_res.status_code == 200
    portal_json = portal_res.json()
    assert portal_json["workspace_name"] == "Client A Onboarding"
    assert portal_json["progress_percentage"] == 50
    assert portal_json["welcome_message"] == "Welcome Client A Corp!"
    assert len(portal_json["tasks"]) == 2
    assert len(portal_json["document_requests"]) == 1
    assert "internal_notes" not in portal_json
    assert "CONFIDENTIAL INTERNAL NOTE" not in portal_res.text

    # Unpublish hides it again
    unpub = client.post(f"/api/workspaces/{ws_id}/unpublish", headers=headers_a)
    assert unpub.status_code == 200
    assert client.get(f"/api/portal/{public_token}").status_code == 404

    # Dashboard reflects real counts
    dash = client.get("/api/dashboard", headers=headers_a).json()
    assert dash["total_clients"] == 1
    assert dash["completed_tasks"] == 1
    assert dash["pending_tasks"] == 1
    assert dash["overall_completion_percentage"] == 50
