# ClientFlow

**Turn a simple conversation with Claude into a complete, trackable client onboarding workspace.**

ClientFlow is a B2B SaaS platform for client onboarding and workflow management built for digital agencies, software development shops, consulting firms, and freelancers.

> **Core Architecture Principle — Zero Internal AI:**
> ClientFlow contains **no AI models, no LLM inference SDKs, and no AI API keys**. Claude itself (via the customer's own Claude subscription) performs all natural-language reasoning and interacts with ClientFlow exclusively through our remote **Model Context Protocol (MCP)** server over Streamable HTTP.

---

## Problem Statement

Small agencies, development studios, and freelancers spend hours manually setting up onboarding for every new client:
- Collecting company and contact details across emails and chats
- Requesting compliance documents and brand assets
- Building repetitive onboarding checklists and assigning team members
- Setting and tracking deadlines
- Communicating real-time onboarding status back to clients

---

## Business Value Proposition

1. **Zero-friction setup via Claude:** A founder describes a new client in plain English inside Claude. Claude calls ClientFlow's MCP tools to create the client, workspace, checklist tasks, and document requests directly in PostgreSQL.
2. **Persistent SaaS system of record:** Once created, records live permanently in ClientFlow even after the Claude chat closes. Teams can edit tasks, track progress, and manage members in the React dashboard.
3. **Client-ready portal in one click:** Publishing a workspace generates a shareable public URL showing client-safe milestones, progress, deadlines, and document statuses while strictly hiding internal team notes.

---

## Key Features

- **Authentication & Multi-Tenant Isolation:** JWT authentication, bcrypt password hashing, and strict `organization_id` isolation across every REST endpoint and MCP tool.
- **Executive Overview Dashboard:** Live metrics for total clients, active onboarding workspaces, pending/completed tasks, overall completion percentage, recent clients, and upcoming deadlines.
- **Client Management:** Full CRUD for clients, contact details, search, and per-client workspace profiles.
- **Onboarding Workspaces:** Track start dates, target completion deadlines, status (`Draft`, `Active`, `On Hold`, `Completed`), interactive onboarding stages (`Kickoff`, `Document Collection`, `Implementation`, `Review & Launch`), auto-calculated completion percentage, checklists, document requests, client welcome messages, and internal-only notes.
- **Task Management:** Create, edit, delete, assign to team members, set priorities (`Low`, `Medium`, `High`), update statuses (`To Do`, `In Progress`, `Completed`), and filter by status/priority.
- **Team Management:** Manage employees, assign onboarding tasks, and monitor per-member completion rates.
- **Workspace Publishing & Public Client Portal:** Preview, publish/unpublish, and share a responsive `/portal/:token` page with clients—exposing only client-safe data.
- **Remote MCP Server (Streamable HTTP):** Official Python MCP SDK (`mcp`) server mounted at `/mcp` (and tokenized `/mcp/t/<token>`) with per-organization rotatable API tokens.

---

## Architecture

```mermaid
flowchart LR
    U[Agency Owner] -->|Natural Language| C[Claude Desktop / Claude Code / Claude Web]
    C -->|Streamable HTTP + Bearer MCP Token| MCP[ClientFlow Remote MCP Server /mcp]
    U -->|Browser HTTPS| FE[React + Vite + Tailwind Frontend]
    FE -->|REST API + JWT| API[FastAPI REST Endpoints /api]
    MCP --> SVC[Shared Business Logic Services]
    API --> SVC
    SVC --> DB[(PostgreSQL / Supabase)]
    CL[External Client] -->|Shareable URL /portal/:token| FE
```

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router
- **Backend:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.1, Alembic, PyJWT, bcrypt
- **MCP Server:** Official Python MCP SDK (`mcp`) using **Streamable HTTP** transport
- **Database:** PostgreSQL (Supabase / Render PostgreSQL in production; SQLite fallback for zero-config local dev)
- **Deployment:** Vercel (Frontend), Render (FastAPI + Remote MCP Server), Supabase (Managed PostgreSQL)

---

## Project Structure

```text
.
├── backend/
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/001_initial_schema.py
│   ├── app/
│   │   ├── api/            # FastAPI REST routers (/api/*)
│   │   ├── auth/           # Password hashing & JWT dependencies
│   │   ├── database/       # SQLAlchemy engine, session, base, demo seed
│   │   ├── mcp/            # Official MCP SDK server, tools & auth middleware
│   │   ├── models/         # Relational SQLAlchemy models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Shared business logic (used by both REST & MCP)
│   │   ├── utils/          # Date parsing & domain exceptions
│   │   ├── config.py
│   │   └── main.py
│   ├── tests/              # Automated REST, isolation & Streamable HTTP MCP tests
│   ├── alembic.ini
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI primitives (Modal, Badge, Button, etc.)
│   │   ├── contexts/       # AuthContext & ToastContext
│   │   ├── layouts/        # Responsive Sidebar DashboardLayout
│   │   ├── pages/          # Overview, Clients, Workspaces, Tasks, Team, Settings, Portal
│   │   ├── services/       # Typed API client
│   │   └── types/          # TypeScript interfaces
│   ├── vercel.json
│   └── .env.example
├── render.yaml
└── README.md
```

---

## Database Schema

All tenant-scoped tables enforce `organization_id` foreign keys and indexed queries:

| Table | Key Columns |
| --- | --- |
| `organizations` | `id`, `name`, `mcp_token` (unique), `created_at` |
| `users` | `id`, `name`, `email` (unique), `password_hash`, `organization_id`, `created_at` |
| `clients` | `id`, `organization_id`, `name`, `email`, `company`, `phone`, `description`, `created_at` |
| `team_members` | `id`, `organization_id`, `name`, `email`, `role`, `created_at` |
| `workspaces` | `id`, `organization_id`, `client_id`, `name`, `description`, `start_date`, `deadline`, `status`, `current_stage`, `client_welcome_message`, `internal_notes`, `is_published`, `public_token` (unique), `created_at` |
| `tasks` | `id`, `organization_id`, `workspace_id`, `title`, `description`, `status`, `priority`, `deadline`, `assigned_to`, `created_at` |
| `document_requests` | `id`, `organization_id`, `workspace_id`, `document_name`, `description`, `status`, `created_at` |

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env

# Run database migrations
alembic upgrade head

# Start FastAPI + Remote MCP Server on http://localhost:8000
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### 3. Demo Account Credentials

When `SEED_DEMO_DATA=true` on a fresh database, ClientFlow seeds a sample agency account:
- **Email:** `demo@clientflow.app`
- **Password:** `DemoUser123!`
- **Demo MCP Token:** `cf_mcp_demo_acme_studio_9f4b2c8e1a7d`

*(You can also register a brand-new organization directly on `/register`, which automatically generates a unique `mcp_token` visible in **Settings**.)*

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (or SQLite for local dev) | `postgresql+psycopg://postgres:pass@db.xxx.supabase.co:5432/postgres` |
| `SECRET_KEY` | Signing secret for JWT tokens | `64-char-random-string` |
| `FRONTEND_URL` | Public frontend base URL (used for portal links & CORS) | `https://clientflow.vercel.app` |
| `BACKEND_URL` | Public backend base URL | `https://clientflow-backend.onrender.com` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `https://clientflow.vercel.app,http://localhost:5173` |
| `SEED_DEMO_DATA` | Seed demo account when DB has zero users (`true`/`false`) | `true` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Backend API base URL (leave empty in local Vite proxy mode) | `https://clientflow-backend.onrender.com` |

---

## Remote MCP Server Setup & Tools

The MCP server runs on **Streamable HTTP** transport at `/mcp` (plus `/mcp/t/<MCP_TOKEN>` for clients without custom header configuration).

### Exposed MCP Tools

1. `create_client(name, email, company, phone?, description?)` — Creates a client in the authenticated organization.
2. `list_clients(search?)` — Lists existing clients in the organization.
3. `create_workspace(client_id, workspace_name, description?, start_date?, deadline?)` — Creates an onboarding workspace.
4. `add_task(workspace_id, task_name, description?, priority?, deadline?, assigned_to?)` — Adds a task to a workspace (supports assigning by team member ID, email, or name).
5. `update_task(task_id, task_name?, description?, status?, priority?, deadline?)` — Updates an existing task.
6. `list_tasks(workspace_id)` — Lists tasks for a workspace.
7. `add_document_request(workspace_id, document_name, description?)` — Adds a client document requirement.
8. `update_workspace(workspace_id, workspace_name?, description?, deadline?, status?)` — Updates workspace metadata.
9. `publish_workspace(workspace_id)` — Publishes the workspace and returns the shareable `portal_url`.
10. `get_workspace(workspace_id)` — Returns complete workspace details, tasks, document requests, and progress %.
11. `list_workspaces(client_id?)` — Lists workspaces in the organization.
12. `list_team_members()` — Lists team members available for task assignment.

---

## Connecting Claude to ClientFlow MCP

Log into ClientFlow -> **Settings** to copy your organization's live MCP URL and token.

### Option A: Claude Code (HTTP Transport)

```bash
claude mcp add --transport http clientflow https://YOUR-BACKEND-URL/mcp \
  --header "Authorization: Bearer YOUR_ORG_MCP_TOKEN"
```

### Option B: Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "clientflow": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://YOUR-BACKEND-URL/mcp",
        "--header",
        "Authorization: Bearer YOUR_ORG_MCP_TOKEN"
      ]
    }
  }
}
```

### Option C: Tokenized Custom Connector URL

For MCP connectors that accept only a single remote URL without custom headers:

```text
https://YOUR-BACKEND-URL/mcp/t/YOUR_ORG_MCP_TOKEN
```

### Example Claude Prompts

```text
Create a client onboarding workspace for ABC Technologies. The client contact is Rahul Sharma and his email is rahul@example.com.
Create an onboarding workspace called ABC Technologies - New Client Onboarding.
Add these tasks:
Collect company registration documents.
Collect brand guidelines.
Gather project requirements.
Schedule the kickoff meeting.
Assign the development team.
Set the onboarding deadline to 10 days from the start date.
Add document requests for company registration and brand guidelines.
Create the workspace and publish it.
```

---

## Running Tests

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Deployment Guide

### 1. Database (Supabase PostgreSQL)
1. Create a new Supabase project.
2. Copy the PostgreSQL connection string (Session Pooler or Direct URI) and replace the scheme prefix with `postgresql+psycopg://`.

### 2. Backend + Remote MCP Server (Render)
1. Connect your GitHub repository to Render using `render.yaml` (or create a Web Service with `rootDir: backend`).
2. Build Command: `pip install -r requirements.txt`
3. Start Command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set `DATABASE_URL`, `SECRET_KEY`, `FRONTEND_URL`, `BACKEND_URL`, and `CORS_ORIGINS`.
5. Your remote MCP endpoint will be live over HTTPS at `https://<your-render-service>.onrender.com/mcp`.

### 3. Frontend (Vercel)
1. Import the repository in Vercel with Root Directory set to `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist` (`frontend/vercel.json` handles SPA routing).
3. Set environment variable `VITE_API_URL=https://<your-render-service>.onrender.com`.
4. Update `FRONTEND_URL` and `CORS_ORIGINS` on Render to include your Vercel domain.

---

## Business Model & Pricing

ClientFlow targets **digital marketing agencies, software development agencies, freelancers, and consulting firms**.

### Proposed Pricing Tiers *(Assumptions — not verified market prices)*

| Plan | Price | Target Scope |
| --- | --- | --- |
| **Free** | ₹0 / month | Up to 2 active clients |
| **Starter** | ₹499 / month | Up to 15 active clients |
| **Professional** | ₹1,499 / month | Up to 50 active clients |
| **Business** | ₹3,999 / month | Multiple employees and advanced management |

**Unit Economics Advantage:** ClientFlow earns recurring SaaS subscription revenue by providing persistent workflow infrastructure, structured client records, team task tracking, and shareable client portals. Customers use their own Claude subscription for AI reasoning, keeping ClientFlow's infrastructure costs strictly limited to standard web hosting and PostgreSQL storage—with zero per-token AI inference costs.
