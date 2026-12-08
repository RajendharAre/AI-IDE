# AI IDE

**A browser-based, VS Code-style workspace for planning software tasks and generating small web projects with Google Gemini.**

**Developed by Rajendhar with AI assistance.**

## Technology stack

| Area | Technologies |
|---|---|
| 🖥️ Frontend | React, Vite, Monaco Editor |
| 🐍 Backend | Python, FastAPI, Uvicorn |
| 🧠 AI | Google Gemini through the `google-genai` SDK |
| 📝 Markdown | `react-markdown` |
| 📁 Storage | Local files under `backend/workspace/` |

## What it does

- **Plan:** send a task description to Gemini, receive a Markdown plan, save it under `plans/`, and read it in the formatted Markdown preview.
- **Execute:** ask Gemini to generate a small static web project. The backend parses the response and writes usable file records under `projects/`; open its preview in a separate browser tab.
- **Explore and edit:** browse workspace files, open them in Monaco, edit and save them, and create, rename, or delete files and folders.
- **Preview:** right-click an HTML file for a separate-tab preview. Generated projects also have an **Open Preview in New Tab** link.

Generated projects are intended to be plain HTML, CSS, and JavaScript. They are stored on disk and remain available after the application restarts.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React UI, port 5173"]
    Vite["Vite dev server<br/>frontend"]
    API["FastAPI<br/>backend, port 8000"]
    LLM["llm.py<br/>Gemini client, cache, parsing"]
    Prompts["prompts.py<br/>Plan and Execute instructions"]
    Workspace["workspace.py<br/>Local workspace files"]
    Gemini["Google Gemini API"]
    Disk[("backend/workspace/<br/>plans and projects")]

    Browser --> Vite
    Vite -->|"Proxy /api, /preview,<br/>/workspace-preview"| API
    API --> LLM
    API --> Workspace
    LLM --> Prompts
    LLM --> Gemini
    Workspace --> Disk
```

### Request lifecycle

1. The browser loads the React application from Vite.
2. Frontend components call the shared `api.js` wrapper. During development, Vite forwards API and preview requests to FastAPI on port `8000`.
3. `backend/main.py` validates request bodies and routes each operation:
   - File operations use `backend/workspace.py`.
   - Plan and Execute operations call `backend/llm.py`.
4. `backend/llm.py` builds a Gemini request using instructions from `backend/prompts.py`. Execute responses are parsed and filtered for usable file records before files are written.
5. Generated plans and projects are saved under `backend/workspace/plans/` and `backend/workspace/projects/`.
6. FastAPI serves project previews from `/preview/` and workspace HTML previews from `/workspace-preview/`.

### Main API routes

| Method and route | Purpose |
|---|---|
| `GET /api/files` | Return the nested workspace tree. |
| `GET /api/file?path=...` | Read a workspace file. |
| `PUT /api/file` | Save file content. |
| `POST /api/files` | Create a file or folder in a parent folder. |
| `PATCH /api/file` | Rename a file or folder. |
| `DELETE /api/file?path=...` | Delete a file or folder. |
| `POST /api/plan` | Generate and save a Markdown plan. |
| `POST /api/execute` | Generate and save a static web project. |

FastAPI's interactive API documentation is available at `http://127.0.0.1:8000/docs` while the backend is running.

## Run locally

### Prerequisites

- Python 3.11 or newer
- Node.js 18 or newer (Node.js 20 is recommended)
- A Google Gemini API key

### 1. Configure and start the backend

In PowerShell, from the project root:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and set `GEMINI_API_KEY` to your own key. `GEMINI_MODEL` defaults to `gemini-2.5-flash`; set it to a model available to your account if needed. Keep the key private and do not put it in frontend code.

Start the backend from the `backend/` directory:

```powershell
uvicorn main:app --reload --port 8000
```

Keep this terminal running. Verify the service at `http://127.0.0.1:8000/docs`.

### 2. Install and start the frontend

Open a second terminal at the project root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Local URL printed by Vite, normally `http://localhost:5173/`. Keep both servers running; Vite's development proxy expects the backend at `127.0.0.1:8000`.

For detailed setup and troubleshooting, see [docs/SETUP.md](docs/SETUP.md).

## Configuration and dependencies

- Backend dependencies and their minimum versions are listed in `backend/requirements.txt`.
- Frontend scripts and direct dependencies are declared in `frontend/package.json`.
- `frontend/package-lock.json` records the resolved npm dependency tree for repeatable installs with `npm ci`.
- `frontend/vite.config.js` enables the React plugin and configures the development proxy to FastAPI.
- `GEMINI_API_KEY` and `GEMINI_MODEL` are read by the backend from its environment.

The backend is Python-based. It does not use `package.json`, `package-lock.json`, or a Vite configuration; its dependency manifest is `backend/requirements.txt`.

## AI behavior, errors, and cost

- Identical prompts and model settings are cached in memory by `llm.py`. The cache is process-local and clears when the backend restarts.
- Gemini rate-limit errors (`429` / `RESOURCE_EXHAUSTED`) receive up to two 15-second waits and retries (three attempts total). Other provider errors are not retried by this code.
- The backend currently returns Gemini or parsing error details as an HTTP `502` response. The frontend displays the returned message. A production service should log provider details privately and map them to concise, user-safe messages.
- This project does **not** implement a spending ceiling, per-user quota, or persistent usage ledger. The in-memory cache can avoid repeat calls but is not cost control. For a deployed service, combine provider-side quota and billing monitoring with application-side request budgets, usage accounting, and a circuit breaker.

## Security and current limitations

- Workspace paths are resolved and checked to keep file operations within `backend/workspace/`.
- The Gemini API key belongs on the backend only. Do not commit the local environment file.
- The app has no user authentication or authorization and is intended for local development, not direct public exposure.
- Generated code is written to the workspace and served as a browser preview. Treat generated files as untrusted; the preview runs in a separate tab and is not an execution sandbox.
- Execute supports small static browser projects rather than arbitrary server-side applications.
- The project has no database, persistent AI cache, generated-code test runner, or automatic cost enforcement.

## Tests and build

Run the backend's focused workspace tests:

```powershell
cd backend
python -m unittest test_workspace.py
```

Build the frontend:

```powershell
cd frontend
npm run build
```

## Project structure

```text
backend/
  main.py                 FastAPI application and HTTP routes
  llm.py                  Gemini calls, cache, retries, response parsing
  prompts.py              System instructions for Plan and Execute
  workspace.py            Workspace paths, file operations, and naming
  requirements.txt        Python dependencies
  test_workspace.py       Workspace and naming unit tests
  workspace/              Runtime plans and generated projects
frontend/
  index.html              Browser document shell
  package.json            Frontend scripts and direct dependencies
  package-lock.json       Locked npm dependency resolution
  vite.config.js          React plugin and API/preview development proxy
  src/
    main.jsx              React entry point
    App.jsx               IDE layout and shared application state
    api.js                Frontend HTTP client
    styles.css            Application styling
    components/
      FileTree.jsx        Workspace explorer and file actions
      EditorPane.jsx      Monaco editor and Markdown rendering
      PlanPanel.jsx       Plan prompt and result panel
      ExecutePanel.jsx    Project-generation panel and preview link
docs/
  SETUP.md                Detailed local setup and troubleshooting
  ARCHITECTURE.md         Architecture and request flow
```
