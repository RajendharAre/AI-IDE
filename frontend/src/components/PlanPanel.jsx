// Plan tab: ask for a plan, preview it as Markdown, and save it under plans/.
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { api } from "../api.js";

export default function PlanPanel({ onCreated }) {
  const [prompt, setPrompt] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Request a plan, show it, and tell the parent about the saved file.
  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await api.plan(prompt);
      setMarkdown(res.markdown);
      onCreated(res.path);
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
        placeholder="e.g. A to-do list app with steps"
      />
      <button onClick={run} disabled={busy || !prompt.trim()}>
        {busy ? "Planning…" : "Create plan"}
      </button>
      {error && <p className="error">{error}</p>}
      <div className="markdown">
        <ReactMarkdown>{markdown}</ReactMarkdown>
      </div>
    </div>
  );
}
