// Thin wrapper around fetch, so components never build URLs or error handling by hand.
async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Get the nested file tree.
  tree: () => request("/api/files"),
  // Read one file.
  readFile: (path) => request(`/api/file?path=${encodeURIComponent(path)}`),
  // Save one file.
  saveFile: (path, content) =>
    request("/api/file", { method: "PUT", body: JSON.stringify({ path, content }) }),
  // Create, rename, or delete workspace entries.
  createEntry: (parentPath, name, type) =>
    request("/api/files", { method: "POST", body: JSON.stringify({ parent_path: parentPath, name, type }) }),
  renameEntry: (path, newName) =>
    request("/api/file", { method: "PATCH", body: JSON.stringify({ path, new_name: newName }) }),
  deleteEntry: (path) =>
    request(`/api/file?path=${encodeURIComponent(path)}`, { method: "DELETE" }),
  // Create a Markdown plan.
  plan: (prompt) => request("/api/plan", { method: "POST", body: JSON.stringify({ prompt }) }),
  // Generate and write a project.
  execute: (prompt) => request("/api/execute", { method: "POST", body: JSON.stringify({ prompt }) }),
};
