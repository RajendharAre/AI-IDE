// Main layout: explorer on the left, editor in the middle, AI panels on the right.
import { useCallback, useEffect, useState } from "react";
import FileTree from "./components/FileTree.jsx";
import EditorPane from "./components/EditorPane.jsx";
import PlanPanel from "./components/PlanPanel.jsx";
import ExecutePanel from "./components/ExecutePanel.jsx";
import { api } from "./api.js";

export default function App() {
  const [tree, setTree] = useState([]);        // nested file tree
  const [file, setFile] = useState(null);      // open file: {path, content, dirty}
  const [markdownPreview, setMarkdownPreview] = useState(false);
  const [tab, setTab] = useState("plan");      // right panel tab
  const [status, setStatus] = useState("Ready");
  const [explorerWidth, setExplorerWidth] = useState(220);
  const [sideWidth, setSideWidth] = useState(340);
  const [resizeDrag, setResizeDrag] = useState(null);

  // Reload the explorer from the backend.
  const refresh = useCallback(() => {
    api.tree().then(setTree).catch((e) => setStatus(e.message));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Open a file in the editor.
  async function openFile(path) {
    try {
      const f = await api.readFile(path);
      setFile({ ...f, dirty: false });
      setMarkdownPreview(f.path.toLowerCase().endsWith(".md"));
      setStatus(`Opened ${path}`);
    } catch (e) {
      setStatus(e.message);
    }
  }

  // Save the open file to disk.
  async function save() {
    if (!file) return;
    try {
      await api.saveFile(file.path, file.content);
      setFile({ ...file, dirty: false });
      setStatus(`Saved ${file.path}`);
    } catch (e) {
      setStatus(e.message);
    }
  }

  // Open saved HTML in a separate tab, saving current edits first when needed.
  const previewFile = useCallback(async (path) => {
    const previewWindow = window.open("about:blank", "_blank");
    if (!previewWindow) {
      setStatus("Allow pop-ups to open the preview in a new tab.");
      return;
    }
    previewWindow.opener = null;

    try {
      if (file?.path === path && file.dirty) {
        await api.saveFile(file.path, file.content);
        setFile((current) => current?.path === path ? { ...current, dirty: false } : current);
      }
      const encodedPath = path.split("/").map(encodeURIComponent).join("/");
      previewWindow.location.replace(`/workspace-preview/${encodedPath}`);
      setStatus(`Previewing ${path} in a new tab`);
    } catch (e) {
      previewWindow.close();
      setStatus(e.message);
    }
  }, [file]);

  // Ctrl+S (Cmd+S on Mac) saves the open file.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file]);

  // Called after a plan is created: refresh the tree and open the new file.
  function onCreated(path) {
    refresh();
    if (path) openFile(path);
  }

  async function createEntry(parentPath, kind, name) {
    try {
      const result = await api.createEntry(parentPath, name, kind);
      refresh();
      if (kind === "file") {
        setFile({ path: result.path, content: "", dirty: false });
        setMarkdownPreview(result.path.toLowerCase().endsWith(".md"));
      }
      setStatus(`Created ${result.path}`);
    } catch (e) {
      setStatus(e.message);
      throw e;
    }
  }

  async function renameEntry(path, newName) {
    try {
      const result = await api.renameEntry(path, newName);
      if (file?.path === path) {
        setMarkdownPreview(result.path.toLowerCase().endsWith(".md"));
      }
      setFile((current) => {
        if (!current) return current;
        if (current.path === path) return { ...current, path: result.path };
        if (current.path.startsWith(`${path}/`)) {
          return { ...current, path: `${result.path}${current.path.slice(path.length)}` };
        }
        return current;
      });
      refresh();
      setStatus(`Renamed ${path} to ${result.path}`);
    } catch (e) {
      setStatus(e.message);
      throw e;
    }
  }

  async function deleteEntry(path) {
    try {
      await api.deleteEntry(path);
      setFile((current) => {
        if (current?.path === path || current?.path.startsWith(`${path}/`)) return null;
        return current;
      });
      refresh();
      setStatus(`Deleted ${path}`);
    } catch (e) {
      setStatus(e.message);
      throw e;
    }
  }

  function startResize(side, event) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizeDrag({
      side,
      startX: event.clientX,
      startWidth: side === "explorer" ? explorerWidth : sideWidth,
    });
  }

  function moveResize(event) {
    if (!resizeDrag) return;
    const delta = event.clientX - resizeDrag.startX;
    if (resizeDrag.side === "explorer") {
      setExplorerWidth(Math.min(440, Math.max(160, resizeDrag.startWidth + delta)));
    } else {
      setSideWidth(Math.min(520, Math.max(260, resizeDrag.startWidth - delta)));
    }
  }

  function keyboardResize(side, event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    if (side === "explorer") {
      setExplorerWidth((width) => Math.min(440, Math.max(160, width + direction * 10)));
    } else {
      setSideWidth((width) => Math.min(520, Math.max(260, width - direction * 10)));
    }
  }

  return (
    <div
      className="app"
      style={{ "--explorer-width": `${explorerWidth}px`, "--side-width": `${sideWidth}px` }}
    >
      <aside className="explorer">
        <h4>EXPLORER</h4>
        <FileTree
          nodes={tree}
          onOpen={openFile}
          onPreview={previewFile}
          onCreate={createEntry}
          onRename={renameEntry}
          onDelete={deleteEntry}
          activePath={file?.path}
        />
      </aside>

      <div
        className="resize-handle"
        role="separator"
        aria-label="Resize Explorer"
        aria-orientation="vertical"
        aria-valuenow={explorerWidth}
        tabIndex={0}
        onPointerDown={(event) => startResize("explorer", event)}
        onPointerMove={moveResize}
        onPointerUp={() => setResizeDrag(null)}
        onPointerCancel={() => setResizeDrag(null)}
        onKeyDown={(event) => keyboardResize("explorer", event)}
      />

      <main className="editor-area">
        <div className="tabbar">
          <span>{file ? `${file.path}${file.dirty ? " ●" : ""}` : "No file open"}</span>
          <div className="editor-actions">
            {file?.path.toLowerCase().endsWith(".md") && (
              <button onClick={() => setMarkdownPreview((preview) => !preview)}>
                {markdownPreview ? "Edit Markdown" : "Preview Markdown"}
              </button>
            )}
            {file?.dirty && <button onClick={save}>Save</button>}
          </div>
        </div>
        <EditorPane
          file={file}
          onChange={(content) => setFile((f) => ({ ...f, content, dirty: true }))}
          onPreview={previewFile}
          markdownPreview={markdownPreview}
        />
      </main>

      <div
        className="resize-handle"
        role="separator"
        aria-label="Resize AI panel"
        aria-orientation="vertical"
        aria-valuenow={sideWidth}
        tabIndex={0}
        onPointerDown={(event) => startResize("side", event)}
        onPointerMove={moveResize}
        onPointerUp={() => setResizeDrag(null)}
        onPointerCancel={() => setResizeDrag(null)}
        onKeyDown={(event) => keyboardResize("side", event)}
      />

      <aside className="side">
        <div className="tabs">
          <button className={tab === "plan" ? "on" : ""} onClick={() => setTab("plan")}>Plan</button>
          <button className={tab === "execute" ? "on" : ""} onClick={() => setTab("execute")}>Execute</button>
        </div>
        {tab === "plan" ? <PlanPanel onCreated={onCreated} /> : <ExecutePanel onCreated={onCreated} />}
      </aside>

      <footer className="statusbar">{status}</footer>
    </div>
  );
}
