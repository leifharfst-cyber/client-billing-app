// Talks to serve.py's tiny JSON API instead of Microsoft Graph. Same
// read/write/ETag-style contract as before, just backed by a local file's
// modification time instead of a cloud ETag — this keeps store.js (and its
// conflict-dialog UX) unchanged.

export class ConflictError extends Error {
  constructor(filename) {
    super(`"${filename}" was changed elsewhere (maybe from another computer via OneDrive) since it was last loaded.`);
    this.name = "ConflictError";
    this.filename = filename;
  }
}

// Reads a JSON data file. Returns { data: null, etag: null } if the file
// doesn't exist yet (first run) rather than throwing.
export async function readJsonFile(filename) {
  const res = await fetch(`/api/data/${filename}`);
  if (res.status === 404) {
    return { data: null, etag: null };
  }
  if (!res.ok) {
    throw new Error(`Failed to read ${filename}: HTTP ${res.status}`);
  }
  const data = await res.json();
  const etag = res.headers.get("X-File-Mtime");
  return { data, etag };
}

// Writes a JSON data file. Pass the etag (mtime) captured from the last
// read, or null when creating the file for the first time. Throws
// ConflictError if the file changed on disk since that read.
export async function writeJsonFile(filename, data, etag) {
  const headers = { "Content-Type": "application/json" };
  if (etag) headers["X-If-Mtime"] = etag;

  const res = await fetch(`/api/data/${filename}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(data, null, 2),
  });

  if (res.status === 409) {
    throw new ConflictError(filename);
  }
  if (!res.ok) {
    throw new Error(`Failed to write ${filename}: HTTP ${res.status}`);
  }
  return res.headers.get("X-File-Mtime");
}
