<!-- Describes the application components, request flows, storage, and operational boundaries. -->

# Architecture

## System overview

```mermaid
flowchart LR
    Browser["Browser<br/>React UI"]
    Vite["Vite dev server<br/>port 5173"]
    FastAPI["FastAPI API<br/>port 8000"]
    GeminiClient["llm.py"]
    Prompts["prompts.py"]
    WorkspaceHelpers["workspace.py"]
    Gemini["Google Gemini API"]
    Disk[("backend/workspace/<br/>plans and projects")]

    Browser --> Vite
    Vite -->|"/api, /preview,<br/>/workspace-preview"| FastAPI
    FastAPI --> GeminiClient
    FastAPI --> WorkspaceHelpers
    GeminiClient --> Prompts
    GeminiClient --> Gemini
    WorkspaceHelpers --> Disk
```

The browser hosts the IDE interface. Vite serves the frontend and, during development, proxies API and preview requests to FastAPI. The backend owns both the Gemini credential and workspace filesystem operations.

## Component responsibilities

| Component | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Composes the Explorer, editor, and Plan/Execute panels; owns shared UI state and file actions. |
| `frontend/src/api.js` | Sends frontend requests to the backend and converts unsuccessful responses into errors. |
| `frontend/src/components/FileTree.jsx` | Renders the workspace tree and exposes create, rename, delete, open, and preview actions. |
| `frontend/src/components/EditorPane.jsx` | Renders code in Monaco and Markdown in a formatted preview. |
| `frontend/src/components/PlanPanel.jsx` | Submits planning prompts and displays returned Markdown. |
| `frontend/src/components/ExecutePanel.jsx` | Submits project-generation prompts and links to the generated preview. |
| `backend/main.py` | Defines API request models, routes, error responses, and static preview mounts. |
| `backend/llm.py` | Calls Gemini, caches identical raw responses in memory, retries recognized rate-limit errors, and parses Execute output. |
| `backend/prompts.py` | Defines the system instructions for Plan and Execute. |
| `backend/workspace.py` | Resolves workspace paths, lists and modifies files, and derives concise names from prompts. |

## Request flows

### Explorer and editor

1. `GET /api/files` returns a recursive tree from `workspace.build_tree`.
2. `GET /api/file?path=...` reads a file.
3. `PUT /api/file` saves file content.
4. `POST /api/files`, `PATCH /api/file`, and `DELETE /api/file` create, rename, and delete entries.
5. These file operations use `workspace.py`, which resolves paths and confines file access to `backend/workspace/`.

### Plan

1. `PlanPanel.jsx` submits a prompt to `POST /api/plan`.
2. `main.py` validates the prompt and calls `llm.generate_plan`.
3. `llm.py` sends the prompt and `PLAN_SYSTEM` instruction to Gemini.
4. `main.py` saves the Markdown response under `backend/workspace/plans/<slug>.md` and returns it to the frontend.
5. The panel renders the result; the Explorer refreshes and opens the generated file.

### Execute

1. `ExecutePanel.jsx` submits a prompt to `POST /api/execute`.
2. `llm.py` requests JSON output and parses file records from the response.
3. `main.py` writes usable files under `backend/workspace/projects/<slug>/`.
4. The frontend lists the written paths and provides a link to the project preview.

### HTML previews

- `/preview/` serves files from `backend/workspace/projects/`.
- `/workspace-preview/` serves files from the overall workspace so individual HTML files can be previewed.
- Vite proxies both paths to FastAPI during development.
- An open dirty HTML file is saved before the frontend opens its preview URL in a new tab.
- Previewed HTML is not sandboxed. The workspace preview is intended for this local development tool, not for untrusted public content.

## Configuration and persistence

- `backend/requirements.txt` lists Python dependencies.
- `frontend/package.json` defines frontend dependencies and scripts; `frontend/package-lock.json` records resolved npm versions.
- `frontend/vite.config.js` enables the React plugin and configures the development proxy.
- The backend reads `GEMINI_API_KEY` and optional `GEMINI_MODEL` from its environment.
- Plans and projects are stored as ordinary files under `backend/workspace/`. No database is used.
- The response cache is a Python dictionary in one backend process. It is not durable, shared, expiring, or size-limited.

## Error behavior and limitations

- Empty prompts are rejected with HTTP `400`.
- Gemini and parsing exceptions in Plan/Execute are returned as HTTP `502` details and displayed by the frontend. Provider-specific error text is not currently normalized.
- Recognized `429` / `RESOURCE_EXHAUSTED` errors are retried up to three total calls with 15-second waits. Other errors are not retried.
- The application has no authentication, per-user quota, spend ceiling, persistent usage tracking, or generated-code test runner.
- Execute is one model generation request, not a multi-step agent. Malformed JSON or an empty usable result fails rather than being repaired automatically.
- Generated project previews are static browser applications; server-side frameworks are out of scope.

For local installation and troubleshooting, see [SETUP.md](SETUP.md).
