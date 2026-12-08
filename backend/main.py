from typing import Literal

# FastAPI entry point: file explorer, editor save, Plan, and Execute routes.
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import llm
import workspace

app = FastAPI(title="AI IDE API")
workspace.ensure_workspace()

# Serve generated projects and workspace HTML files for browser previews.
app.mount("/preview", StaticFiles(directory=workspace.WORKSPACE / "projects", html=True), name="preview")
app.mount("/workspace-preview", StaticFiles(directory=workspace.WORKSPACE, html=True), name="workspace-preview")


class FileBody(BaseModel):
    # Body for saving a file.
    path: str
    content: str


class EntryBody(BaseModel):
    parent_path: str = ""
    name: str
    type: Literal["file", "folder"]


class RenameBody(BaseModel):
    path: str
    new_name: str


class PromptBody(BaseModel):
    # Body for Plan and Execute requests.
    prompt: str


@app.get("/api/files")
def list_files():
    # Return the workspace as a nested tree.
    return workspace.build_tree()


@app.get("/api/file")
def get_file(path: str):
    # Return one file's text.
    try:
        return {"path": path, "content": workspace.read_file(path)}
    except ValueError as err:
        raise HTTPException(400, str(err))
    except (FileNotFoundError, IsADirectoryError):
        raise HTTPException(404, "File not found")


@app.put("/api/file")
def save_file(body: FileBody):
    # Save text to a file in the workspace.
    try:
        workspace.write_file(body.path, body.content)
    except ValueError as err:
        raise HTTPException(400, str(err))
    return {"ok": True}


@app.post("/api/files")
def create_entry(body: EntryBody):
    try:
        return {"path": workspace.create_entry(body.parent_path, body.name, body.type)}
    except ValueError as err:
        raise HTTPException(400, str(err))
    except FileExistsError:
        raise HTTPException(409, "An entry with that name already exists")
    except FileNotFoundError:
        raise HTTPException(404, "Parent folder not found")


@app.patch("/api/file")
def rename_entry(body: RenameBody):
    try:
        return {"path": workspace.rename_entry(body.path, body.new_name)}
    except ValueError as err:
        raise HTTPException(400, str(err))
    except FileExistsError as err:
        raise HTTPException(409, str(err))
    except FileNotFoundError:
        raise HTTPException(404, "Entry not found")


@app.delete("/api/file")
def delete_entry(path: str):
    try:
        workspace.delete_entry(path)
    except ValueError as err:
        raise HTTPException(400, str(err))
    except FileNotFoundError:
        raise HTTPException(404, "Entry not found")
    return {"ok": True}


@app.post("/api/plan")
def create_plan(body: PromptBody):
    # Ask Gemini for a Markdown plan and save it under plans/.
    if not body.prompt.strip():
        raise HTTPException(400, "Prompt is empty")
    try:
        markdown = llm.generate_plan(body.prompt)
    except Exception as err:
        raise HTTPException(502, f"AI error: {err}")
    rel = f"plans/{workspace.slugify(body.prompt)}.md"
    workspace.write_file(rel, markdown)
    return {"path": rel, "markdown": markdown}


@app.post("/api/execute")
def execute(body: PromptBody):
    # Ask Gemini for a small project, write its files, and return a preview link.
    if not body.prompt.strip():
        raise HTTPException(400, "Prompt is empty")
    try:
        files = llm.generate_project(body.prompt)
    except Exception as err:
        raise HTTPException(502, f"AI error: {err}")

    slug = workspace.slugify(body.prompt)
    written = []
    for f in files:
        rel = f"projects/{slug}/{f['path'].lstrip('/')}"
        try:
            workspace.write_file(rel, f["content"])
            written.append(rel)
        except ValueError:
            continue  # skip any path that tries to escape the workspace

    return {
        "folder": f"projects/{slug}",
        "files": written,
        "preview_url": f"/preview/{slug}/index.html",
    }
