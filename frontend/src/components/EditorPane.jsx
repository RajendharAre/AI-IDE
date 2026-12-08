// Monaco editor (the engine behind VS Code) showing the open file.
import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import ReactMarkdown from "react-markdown";

// Pick a Monaco language from the file extension.
function languageFor(path = "") {
  const ext = path.split(".").pop();
  const map = { py: "python", js: "javascript", jsx: "javascript", html: "html", css: "css", json: "json", md: "markdown" };
  return map[ext] || "plaintext";
}

export default function EditorPane({ file, onChange, onPreview, markdownPreview }) {
  const [editor, setEditor] = useState(null);
  const onPreviewRef = useRef(onPreview);
  onPreviewRef.current = onPreview;

  useEffect(() => {
    if (!editor || !file?.path.toLowerCase().endsWith(".html")) return undefined;
    const action = editor.addAction({
      id: "preview-html-in-new-tab",
      label: "Preview HTML in New Tab",
      contextMenuGroupId: "navigation",
      contextMenuOrder: 1,
      run: () => onPreviewRef.current(file.path),
    });
    return () => action.dispose();
  }, [editor, file?.path]);

  if (!file) {
    return <div className="empty">Open a file from the explorer, or create one with the Plan or Execute tabs.</div>;
  }
  if (markdownPreview && file.path.toLowerCase().endsWith(".md")) {
    return (
      <div className="markdown-preview">
        <ReactMarkdown>{file.content}</ReactMarkdown>
      </div>
    );
  }
  return (
    <Editor
      height="100%"
      theme="vs-dark"
      path={file.path}              // a separate model per file keeps undo history
      language={languageFor(file.path)}
      value={file.content}
      onChange={(value) => onChange(value ?? "")}
      onMount={setEditor}
      options={{ minimap: { enabled: false }, fontSize: 14 }}
    />
  );
}
