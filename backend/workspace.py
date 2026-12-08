# File helpers for the IDE workspace. Every path is kept inside WORKSPACE.
import re
import shutil
from pathlib import Path

# The workspace folder sits next to this file: backend/workspace
WORKSPACE = (Path(__file__).parent / "workspace").resolve()
# Folders hidden from the explorer.
IGNORED = {".git", "__pycache__", "node_modules", ".venv"}


def ensure_workspace():
    # Create the default folders on first run.
    (WORKSPACE / "plans").mkdir(parents=True, exist_ok=True)
    (WORKSPACE / "projects").mkdir(parents=True, exist_ok=True)


def safe_path(rel: str) -> Path:
    # Resolve a relative path and reject anything outside the workspace.
    target = (WORKSPACE / rel).resolve()
    if not target.is_relative_to(WORKSPACE):
        raise ValueError("Path escapes the workspace")
    return target


def build_tree(folder: Path = WORKSPACE) -> list[dict]:
    # Return a nested list of files and folders for the explorer.
    items = []
    # Folders first, then files, both sorted by name.
    for p in sorted(folder.iterdir(), key=lambda x: (x.is_file(), x.name.lower())):
        if p.name in IGNORED or p.name.startswith("."):
            continue
        rel = p.relative_to(WORKSPACE).as_posix()
        if p.is_dir():
            items.append({"name": p.name, "path": rel, "type": "folder", "children": build_tree(p)})
        else:
            items.append({"name": p.name, "path": rel, "type": "file"})
    return items


def read_file(rel: str) -> str:
    # Return a file's text.
    return safe_path(rel).read_text(encoding="utf-8")


def write_file(rel: str, content: str) -> None:
    # Write text to a file, creating folders as needed.
    target = safe_path(rel)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")


def _validate_entry_name(name: str) -> None:
    invalid_characters = '<>:"/\\|?*'
    if (
        not name
        or name in {".", ".."}
        or name != name.strip()
        or name.endswith((".", " "))
        or any(character in invalid_characters or ord(character) < 32 for character in name)
    ):
        raise ValueError("Enter a valid file or folder name")


def create_entry(parent_rel: str, name: str, kind: str) -> str:
    _validate_entry_name(name)
    if kind not in {"file", "folder"}:
        raise ValueError("Entry type must be 'file' or 'folder'")
    parent = WORKSPACE if not parent_rel else safe_path(parent_rel)
    if not parent.is_dir():
        raise FileNotFoundError("Parent folder not found")
    target = parent / name
    if kind == "folder":
        target.mkdir()
    else:
        target.touch(exist_ok=False)
    return target.relative_to(WORKSPACE).as_posix()


def rename_entry(rel: str, new_name: str) -> str:
    target = safe_path(rel)
    if target == WORKSPACE:
        raise ValueError("The workspace root cannot be renamed")
    if not target.exists():
        raise FileNotFoundError("Entry not found")
    _validate_entry_name(new_name)
    destination = target.with_name(new_name)
    if destination.exists():
        raise FileExistsError("An entry with that name already exists")
    target.rename(destination)
    return destination.relative_to(WORKSPACE).as_posix()


def delete_entry(rel: str) -> None:
    target = safe_path(rel)
    if target == WORKSPACE:
        raise ValueError("The workspace root cannot be deleted")
    if not target.exists():
        raise FileNotFoundError("Entry not found")
    if target.is_dir():
        shutil.rmtree(target)
    else:
        target.unlink()


def slugify(text: str) -> str:
    # Keep a short identifying name, not the prompt's instructions or app type.
    words = re.sub(r"[^a-z0-9-]+", " ", text.lower()).split()
    noise = {
        "a", "an", "the", "i", "me", "my", "we", "you", "please", "want", "to",
        "and", "for", "with", "of", "that", "which", "create", "build", "make",
        "develop", "design", "generate", "implement", "simple", "basic", "small",
    }
    words = [word for word in words if word not in noise]
    trailing_noise = {"app", "application", "website", "web", "project", "plan", "steps", "game"}
    while words and words[-1] in trailing_noise:
        words.pop()

    slug = "-".join(words[:4])
    return slug[:40].rstrip("-") or "project"
