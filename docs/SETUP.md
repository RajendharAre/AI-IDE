# Setup guide

Follow these steps in order. Estimated time: 20 minutes.

## 1. Prerequisites

- **Python 3.11 or newer**: run `python --version` (on Windows, try `py --version`).
- **Node.js 18 or newer** (20 recommended): run `node --version`.
- **VS Code** (or any editor) to open the project.

## 2. Get your Gemini API key

1. Open https://aistudio.google.com/app/apikey.
2. Click **Create API key** and copy it.
3. Keep it private. Never paste it into frontend code or commit it to Git.

## 3. Open the project

Unzip `ai-ide.zip` and open the `ai-ide` folder in VS Code.

## 4. Set up the backend

Open a terminal in VS Code and run:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- Windows PowerShell: `.\.venv\Scripts\Activate.ps1`
- macOS / Linux: `source .venv/bin/activate`

Then install the packages and create your config file:

```bash
pip install -r requirements.txt
```

Create the local environment file from the template:

- Windows PowerShell: `Copy-Item .env.example .env`
- Windows Command Prompt: `copy .env.example .env`
- macOS / Linux: `cp .env.example .env`

Open `backend/.env` and replace `your-key-here` with your key:

```
GEMINI_API_KEY=AIza...your key...
GEMINI_MODEL=gemini-2.5-flash
```

Start the server:

```bash
uvicorn main:app --reload --port 8000
```

Check that it works: open http://127.0.0.1:8000/docs. You should see the interactive API page. Leave this terminal running.

## 5. Set up the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. You should see the IDE with an empty explorer.

## 6. Test the features

1. **Plan:** in the right panel, type `A to-do list app with steps` and click **Create plan**. The Markdown plan appears in the panel, is saved under `plans/`, and opens in the editor's formatted Markdown preview.
2. **Execute:** switch to the **Execute** tab, type `A simple timer with start, stop and reset`, and click **Generate & run**. The generated file list appears; click **Open Preview in New Tab** to run the project.
3. **Edit and preview:** open an HTML file, right-click it in the Explorer or editor, and choose the preview action. If the editor has unsaved changes, they are saved before the preview opens.
4. **Manage workspace:** use the Explorer's file/folder icons to create entries at the workspace root. Right-click a folder to create inside it, or right-click an entry to rename or delete it.

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `GEMINI_API_KEY is missing` | Check that `backend/.env` exists and contains your key. Restart uvicorn. |
| `429` or `RESOURCE_EXHAUSTED` | The backend retries recognized rate-limit responses up to three total attempts with 15-second waits. If the request still fails, check your Gemini quota and model access before retrying. |
| `404` or "model not found" | The model name in `.env` isn't available on your key. Find a current free model in AI Studio and set `GEMINI_MODEL`. Restart uvicorn. |
| Frontend shows "Request failed" | The backend isn't running. Check terminal 1 and http://127.0.0.1:8000/docs. |
| Preview is blank | Check that the generated project contains `index.html`. Generated projects are intended to be plain HTML, CSS, and JavaScript. |
| `Port 8000 already in use` | Stop the other program, or run uvicorn with `--port 8001` and update the targets for `/api`, `/preview`, and `/workspace-preview` in `frontend/vite.config.js`. |

Changes to `.env` take effect only after you restart uvicorn.

## 8. Switching to another AI provider later

`backend/llm.py` contains the provider calls. Replacing Gemini requires updating its client and parsing/error behavior, installing the new provider SDK in `backend/requirements.txt`, and verifying that the provider supports the response formats expected by both features.
