// Reads/writes the app's JSON data files in OneDrive via Microsoft Graph.
import { getGraphToken } from "./auth.js";
import { dataFolderPath } from "./config.js";
import { ConflictError } from "./conflict.js";

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

async function authedFetch(url, options = {}) {
  const token = await getGraphToken();
  const headers = { Authorization: `Bearer ${token}`, ...(options.headers || {}) };
  return fetch(url, { ...options, headers, cache: "no-store" });
}

function itemUrl(filename) {
  const path = `${dataFolderPath}/${filename}`.split("/").map(encodeURIComponent).join("/");
  return `${GRAPH_BASE}/me/drive/root:/${path}:`;
}

// Returns { data: null, etag: null } if the file doesn't exist yet.
export async function readJsonFile(filename) {
  const metaRes = await authedFetch(itemUrl(filename) + "?select=eTag,@microsoft.graph.downloadUrl");
  if (metaRes.status === 404) return { data: null, etag: null };
  if (!metaRes.ok) throw new Error(`Failed to read ${filename}: HTTP ${metaRes.status}`);
  const meta = await metaRes.json();

  // Pre-authenticated, short-lived URL; no auth header needed.
  const contentRes = await fetch(meta["@microsoft.graph.downloadUrl"], { cache: "no-store" });
  if (!contentRes.ok) throw new Error(`Failed to read ${filename} content: HTTP ${contentRes.status}`);
  const data = await contentRes.json();
  return { data, etag: meta.eTag };
}

// Pass the etag from the last read, or null when creating the file. Throws
// ConflictError if it changed elsewhere since — never retried automatically.
export async function writeJsonFile(filename, data, etag) {
  const headers = { "Content-Type": "application/json" };
  if (etag) headers["If-Match"] = etag;

  const res = await authedFetch(itemUrl(filename) + "/content", {
    method: "PUT",
    headers,
    body: JSON.stringify(data, null, 2),
  });
  if (res.status === 409 || res.status === 412) throw new ConflictError(filename);
  if (!res.ok) throw new Error(`Failed to write ${filename}: HTTP ${res.status}`);
  const meta = await res.json();
  return meta.eTag;
}
