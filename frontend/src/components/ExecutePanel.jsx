// Execute tab: generate a small project and offer its preview in a separate tab.
import { useState } from "react";
import { api } from "../api.js";

export default function ExecutePanel({ onCreated }) {
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Generate the project, then refresh the explorer so the new files show up.
  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await api.execute(prompt);
      setResult(res);
      onCreated(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <textarea
        rows={4}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="e.g. A simple tic-tac-toe game"
      />
      <button onClick={run} disabled={busy || !prompt.trim()}>
        {busy ? "Generating…" : "Generate & run"}
      </button>
      {error && <p className="error">{error}</p>}
      {result && (
        <>
          <p className="muted">Wrote {result.files.length} files to {result.folder}</p>
          <ul className="filelist">
            {result.files.map((f) => <li key={f}>{f}</li>)}
          </ul>
          <a className="button-link" href={result.preview_url} target="_blank" rel="noopener noreferrer">
            Open Preview in New Tab
          </a>
        </>
      )}
    </div>
  );
}
