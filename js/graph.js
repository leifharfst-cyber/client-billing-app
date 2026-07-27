import { getGraphToken } from "./auth.js";
import { dataFolderPath } from "./config.js";

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

export class ConflictError extends Error {
  constructor(filename) {
    super(`"${filename}" was changed on another device since it was last loaded.`);
    this.name = "ConflictError";
    this.filename = filename;
  }
}

async function authedFetch(url, options = {}) {
  const token = await getGraphToken();
  const headers = { Authorization: `Bearer ${token}`, ...(options.headers || {}) };
  return fetch(url, { ...options, headers });
}

function itemPath(filename) {
  return `${GRAPH_BASE}/me/drive/root:/${dataFolderPath}/${filename}`;
}

// Reads a JSON data file. Returns { data: null, etag: null } if the file
// doesn't exist yet (first run) rather than throwing.
export async function readJsonFile(filename) {
  const metaRes = await authedFetch(itemPath(filename));
  if (metaRes.status === 404) {
    return { data: null, etag: null };
  }
  if (!metaRes.ok) {
    throw new Error(`Failed to read ${filename}: HTTP ${metaRes.status}`);
  }
  const meta = await metaRes.json();

  const contentRes = await authedFetch(itemPath(filename) + ":/content");
  if (!contentRes.ok) {
    throw new Error(`Failed to read ${filename} content: HTTP ${contentRes.status}`);
  }
  const data = await contentRes.json();
  return { data, etag: meta.eTag };
}

// Writes a JSON data file. Pass the etag captured from the last read (or
// null when creating the file for the first time). Throws ConflictError on
// a 409/412 — callers must not retry automatically; surface it to the user.
export async function writeJsonFile(filename, data, etag) {
  const headers = { "Content-Type": "application/json" };
  if (etag) headers["If-Match"] = etag;

  const res = await authedFetch(itemPath(filename) + ":/content", {
    method: "PUT",
    headers,
    body: JSON.stringify(data, null, 2),
  });

  if (res.status === 409 || res.status === 412) {
    throw new ConflictError(filename);
  }
  if (!res.ok) {
    throw new Error(`Failed to write ${filename}: HTTP ${res.status}`);
  }
  const meta = await res.json();
  return meta.eTag;
}
