// Explorer tree with file actions, context menus, and create/rename/delete dialogs.
import { useEffect, useState } from "react";

function EntryGlyph({ folder }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {folder
        ? <path d="M1.5 3.5h5l1.5 2h6.5v7h-13z" />
        : <path d="M3 1.5h6l4 4v9H3z M9 1.5v4h4 M5 8h6 M5 10.5h6" />}
    </svg>
  );
}

function Node({ node, depth, onOpen, onContextMenu, activePath }) {
  const [open, setOpen] = useState(depth < 1);
  const isFolder = node.type === "folder";

  return (
    <div>
      <div
        className={`row ${activePath === node.path ? "active" : ""}`}
        style={{ paddingLeft: 10 + depth * 14 }}
        onClick={() => (isFolder ? setOpen(!open) : onOpen(node.path))}
        onContextMenu={(event) => {
          event.preventDefault();
          onContextMenu(event, node);
        }}
      >
        {isFolder && <span className="folder-caret">{open ? "▾" : "▸"}</span>}
        <span className={`entry-glyph ${isFolder ? "folder-glyph" : ""}`}>
          <EntryGlyph folder={isFolder} />
        </span>
        <span>{node.name}</span>
      </div>
      {isFolder && open &&
        node.children.map((child) => (
          <Node
            key={child.path}
            node={child}
            depth={depth + 1}
            onOpen={onOpen}
            onContextMenu={onContextMenu}
            activePath={activePath}
          />
        ))}
    </div>
  );
}

export default function FileTree({ nodes, onOpen, onPreview, onCreate, onRename, onDelete, activePath }) {
  const [contextMenu, setContextMenu] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [entryName, setEntryName] = useState("");
  const [operationError, setOperationError] = useState("");

  useEffect(() => {
    if (!contextMenu) return undefined;
    const closeMenu = () => setContextMenu(null);
    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", closeMenu);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", closeMenu);
    };
  }, [contextMenu]);

  function showDialog(nextDialog, initialName = "") {
    setContextMenu(null);
    setDialog(nextDialog);
    setEntryName(initialName);
    setOperationError("");
  }

  async function submitDialog(event) {
    event.preventDefault();
    setOperationError("");
    try {
      if (dialog.kind === "create") {
        await onCreate(dialog.parentPath, dialog.entryType, entryName.trim());
      } else if (dialog.kind === "rename") {
        await onRename(dialog.path, entryName.trim());
      } else {
        await onDelete(dialog.path);
      }
      setDialog(null);
    } catch (error) {
      setOperationError(error.message);
    }
  }

  function openCreateDialog(parentPath, entryType) {
    showDialog({
      kind: "create",
      parentPath,
      entryType,
      title: `Create ${entryType === "file" ? "File" : "Folder"}`,
    });
  }

  function openContextMenu(event, node) {
    setContextMenu({
      x: Math.min(event.clientX, window.innerWidth - 210),
      y: Math.min(event.clientY, window.innerHeight - 190),
      node,
    });
  }

  const isHtml = contextMenu?.node.name.toLowerCase().endsWith(".html");

  return (
    <>
      <div className="explorer-actions">
        <button
          className="explorer-action"
          title="New File"
          aria-label="New File"
          onClick={() => openCreateDialog("", "file")}
        >
          <span className="action-glyph"><EntryGlyph folder={false} /><b>+</b></span>
        </button>
        <button
          className="explorer-action"
          title="New Folder"
          aria-label="New Folder"
          onClick={() => openCreateDialog("", "folder")}
        >
          <span className="action-glyph"><EntryGlyph folder /><b>+</b></span>
        </button>
      </div>

      {nodes.length
        ? nodes.map((node) => (
          <Node
            key={node.path}
            node={node}
            depth={0}
            onOpen={onOpen}
            onContextMenu={openContextMenu}
            activePath={activePath}
          />
        ))
        : <p className="muted explorer-empty">Workspace is empty.</p>}

      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          onContextMenu={(event) => event.preventDefault()}
        >
          {contextMenu.node.type === "folder" && (
            <>
              <button role="menuitem" onClick={() => openCreateDialog(contextMenu.node.path, "file")}>New File Here</button>
              <button role="menuitem" onClick={() => openCreateDialog(contextMenu.node.path, "folder")}>New Folder Here</button>
              <div className="context-divider" />
            </>
          )}
          {isHtml && (
            <button role="menuitem" onClick={() => {
              onPreview(contextMenu.node.path);
              setContextMenu(null);
            }}>
              Preview in New Tab
            </button>
          )}
          <button
            role="menuitem"
            onClick={() => showDialog({ kind: "rename", path: contextMenu.node.path, title: "Rename" }, contextMenu.node.name)}
          >
            Rename
          </button>
          <button
            className="danger-action"
            role="menuitem"
            onClick={() => showDialog({
              kind: "delete",
              path: contextMenu.node.path,
              title: "Delete",
              isFolder: contextMenu.node.type === "folder",
            })}
          >
            Delete
          </button>
        </div>
      )}

      {dialog && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialog(null);
        }}>
          <form className="entry-dialog" onSubmit={submitDialog}>
            <h3>{dialog.title}</h3>
            {dialog.kind === "delete" ? (
              <p>
                Delete <strong>{dialog.path}</strong>?
                {dialog.isFolder && " The folder and its contents will be removed."}
              </p>
            ) : (
              <label>
                Name
                <input
                  autoFocus
                  value={entryName}
                  onChange={(event) => setEntryName(event.target.value)}
                  placeholder={dialog.entryType === "folder" ? "Folder name" : "File name"}
                />
              </label>
            )}
            {operationError && <p className="error">{operationError}</p>}
            <div className="dialog-actions">
              <button type="button" className="secondary-button" onClick={() => setDialog(null)}>Cancel</button>
              <button type="submit" className={dialog.kind === "delete" ? "delete-button" : ""}>
                {dialog.kind === "create" ? "Create" : dialog.kind === "rename" ? "Rename" : "Delete"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
