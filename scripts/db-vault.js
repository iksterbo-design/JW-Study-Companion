/**
 * IndexedDB vault for study sessions, notes, outlines, bookmarks, and preferences.
 * JSON and Markdown exports round-trip through parseVaultDocument.
 */

export const VAULT_NAME = "jw-study-vault";
export const VAULT_VERSION = 1;
export const VAULT_FORMAT = 1;
export const PREF_ID = "prefs";
export const DRAFT_NOTE_ID = "note-draft";

const STORE_NAMES = ["sessions", "notes", "outlines", "bookmarks", "preferences"];

let opening = null;

export function createId(prefix) {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return prefix + "-" + cryptoObj.randomUUID();
  }
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

export function openVault() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open(VAULT_NAME, VAULT_VERSION);
    request.onerror = () => {
      opening = null;
      reject(request.error || new Error("The study vault could not be opened."));
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("sessions")) {
        const store = db.createObjectStore("sessions", { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains("notes")) {
        const store = db.createObjectStore("notes", { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
        store.createIndex("sessionId", "sessionId");
      }
      if (!db.objectStoreNames.contains("outlines")) {
        const store = db.createObjectStore("outlines", { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
        store.createIndex("sessionId", "sessionId");
      }
      if (!db.objectStoreNames.contains("bookmarks")) {
        const store = db.createObjectStore("bookmarks", { keyPath: "id" });
        store.createIndex("reference", "reference");
        store.createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("preferences")) {
        db.createObjectStore("preferences", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
  return opening;
}

function runStore(db, storeName, mode, worker) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      result = worker(store);
    } catch (error) {
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error("Vault transaction failed."));
    tx.onabort = () => reject(tx.error || new Error("Vault transaction aborted."));
  });
}

export async function putRecord(storeName, record) {
  if (!record || !record.id) throw new Error("A vault record needs an id.");
  const db = await openVault();
  const row = Object.assign({}, record);
  if (!row.updatedAt) row.updatedAt = new Date().toISOString();
  await runStore(db, storeName, "readwrite", (store) => {
    store.put(row);
  });
  return row;
}

export async function getRecord(storeName, id) {
  const db = await openVault();
  return runStore(db, storeName, "readonly", (store) => requestResult(store.get(id)));
}

export async function deleteRecord(storeName, id) {
  const db = await openVault();
  await runStore(db, storeName, "readwrite", (store) => {
    store.delete(id);
  });
}

export async function getAll(storeName) {
  const db = await openVault();
  const rows = await runStore(db, storeName, "readonly", (store) => requestResult(store.getAll()));
  return Array.isArray(rows) ? rows : [];
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function clampScale(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 1;
  const tenths = Math.round(number * 10);
  return Math.min(16, Math.max(9, tenths)) / 10;
}

export function normalizePreferences(input) {
  const source = input || {};
  const engines = ["auto", "ollama", "hermes", "offline"];
  const engine = engines.indexOf(source.engine) >= 0 ? source.engine : "auto";
  const drawers = source.drawers || {};
  const draft = source.draft || {};
  return {
    id: PREF_ID,
    fontScale: clampScale(source.fontScale == null ? 1 : source.fontScale),
    highContrast: source.highContrast === true,
    engine: engine,
    drawers: {
      outline: drawers.outline === true,
      notes: drawers.notes === true,
      vault: drawers.vault === true
    },
    drawersSet: source.drawersSet === true,
    draft: {
      reference: String(draft.reference || ""),
      topic: String(draft.topic || ""),
      scriptureText: String(draft.scriptureText || ""),
      prompt: String(draft.prompt || ""),
      scriptureId: String(draft.scriptureId || "")
    },
    updatedAt: source.updatedAt || new Date().toISOString()
  };
}

export async function loadPreferences() {
  const row = await getRecord("preferences", PREF_ID);
  if (!row) return null;
  return normalizePreferences(row);
}

export async function savePreferences(partial) {
  const current = (await loadPreferences()) || normalizePreferences({});
  const next = normalizePreferences(Object.assign({}, current, partial, {
    drawers: Object.assign({}, current.drawers, partial && partial.drawers),
    draft: Object.assign({}, current.draft, partial && partial.draft),
    drawersSet: partial && Object.prototype.hasOwnProperty.call(partial, "drawersSet")
      ? partial.drawersSet
      : current.drawersSet,
    updatedAt: new Date().toISOString()
  }));
  if (partial && partial.drawers) next.drawersSet = true;
  await putRecord("preferences", next);
  return next;
}

export async function exportSnapshot() {
  const [sessions, notes, outlines, bookmarks, preferences] = await Promise.all([
    getAll("sessions"),
    getAll("notes"),
    getAll("outlines"),
    getAll("bookmarks"),
    getAll("preferences")
  ]);
  return {
    app: "jw-study-companion",
    format: VAULT_FORMAT,
    exportedAt: new Date().toISOString(),
    sessions: sessions,
    notes: notes,
    outlines: outlines,
    bookmarks: bookmarks,
    preferences: preferences
  };
}

export function serializeVaultJson(snapshot) {
  return JSON.stringify(snapshot, null, 2);
}

export function serializeVaultMarkdown(snapshot) {
  const lines = [
    "# JW Study Companion Vault",
    "",
    "- format: " + String(snapshot.format || VAULT_FORMAT),
    "- exportedAt: " + String(snapshot.exportedAt || ""),
    ""
  ];
  writeSection(lines, "Preferences", "Preference", snapshot.preferences || [], preferenceFields);
  writeSection(lines, "Sessions", "Session", snapshot.sessions || [], sessionFields);
  writeSection(lines, "Notes", "Note", snapshot.notes || [], noteFields);
  writeSection(lines, "Outlines", "Outline", snapshot.outlines || [], outlineFields);
  writeSection(lines, "Bookmarks", "Bookmark", snapshot.bookmarks || [], bookmarkFields);
  return lines.join("\n");
}

function preferenceFields(row, lines) {
  writeScalar(lines, "fontScale", row.fontScale);
  writeScalar(lines, "highContrast", row.highContrast === true);
  writeScalar(lines, "engine", row.engine || "auto");
  writeScalar(lines, "drawersSet", row.drawersSet === true);
  writeScalar(lines, "updatedAt", row.updatedAt || "");
  writeScalar(lines, "drawers", JSON.stringify(row.drawers || {}));
  writeScalar(lines, "draft", JSON.stringify(row.draft || {}));
}

function sessionFields(row, lines) {
  writeScalar(lines, "title", row.title || "");
  writeScalar(lines, "reference", row.reference || "");
  writeScalar(lines, "topic", row.topic || "");
  writeScalar(lines, "outlineId", row.outlineId || "");
  writeScalar(lines, "noteId", row.noteId || "");
  writeScalar(lines, "source", row.source || "");
  writeScalar(lines, "createdAt", row.createdAt || "");
  writeScalar(lines, "updatedAt", row.updatedAt || "");
  writeFence(lines, "prompt", row.prompt || "");
}

function noteFields(row, lines) {
  writeScalar(lines, "sessionId", row.sessionId || "");
  writeScalar(lines, "createdAt", row.createdAt || "");
  writeScalar(lines, "updatedAt", row.updatedAt || "");
  writeFence(lines, "body", row.body || "");
}

function outlineFields(row, lines) {
  writeScalar(lines, "sessionId", row.sessionId || "");
  writeScalar(lines, "reference", row.reference || "");
  writeScalar(lines, "topic", row.topic || "");
  writeScalar(lines, "source", row.source || "");
  writeScalar(lines, "createdAt", row.createdAt || "");
  writeScalar(lines, "updatedAt", row.updatedAt || "");
  writeFence(lines, "prompt", row.prompt || "");
  writeFence(lines, "markdown", row.markdown || "");
}

function bookmarkFields(row, lines) {
  writeScalar(lines, "reference", row.reference || "");
  writeScalar(lines, "label", row.label || "");
  writeScalar(lines, "createdAt", row.createdAt || "");
  writeFence(lines, "excerpt", row.excerpt || "");
}

function writeSection(lines, heading, kind, rows, writer) {
  lines.push("## " + heading, "");
  rows.forEach((row) => {
    if (!row || !row.id) return;
    lines.push("### " + kind + " " + row.id, "");
    writer(row, lines);
    lines.push("");
  });
}

function writeScalar(lines, key, value) {
  const text = value == null ? "" : String(value).replace(/\r?\n/g, " ");
  lines.push("- " + key + ": " + text);
}

function fenceSize(value) {
  let size = 3;
  const text = String(value);
  while (text.indexOf("`".repeat(size)) !== -1) size += 1;
  return size;
}

function writeFence(lines, key, value) {
  const text = String(value || "");
  if (!text) return;
  const mark = "`".repeat(fenceSize(text));
  lines.push("#### " + key);
  lines.push(mark + "text");
  lines.push(text);
  lines.push(mark);
}

export function parseVaultDocument(text) {
  const source = String(text || "").replace(/^\uFEFF/, "").trim();
  if (!source) throw new Error("The vault file is empty.");
  if (source.charAt(0) === "{") return normalizeSnapshot(JSON.parse(source));
  return parseVaultMarkdown(source);
}

function normalizeSnapshot(data) {
  if (!data || data.app !== "jw-study-companion" || Number(data.format) !== VAULT_FORMAT) {
    throw new Error("This file is not a JW Study Companion vault export.");
  }
  return {
    app: "jw-study-companion",
    format: VAULT_FORMAT,
    exportedAt: String(data.exportedAt || ""),
    sessions: asRows(data.sessions),
    notes: asRows(data.notes),
    outlines: asRows(data.outlines),
    bookmarks: asRows(data.bookmarks),
    preferences: asRows(data.preferences).map((row) => normalizePreferences(row))
  };
}

function asRows(value) {
  return Array.isArray(value) ? value.filter((row) => row && row.id) : [];
}

export function parseVaultMarkdown(text) {
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  if (!lines.length || lines[0].trim() !== "# JW Study Companion Vault") {
    throw new Error("This file is not a JW Study Companion vault export.");
  }
  const snapshot = {
    app: "jw-study-companion",
    format: 0,
    exportedAt: "",
    sessions: [],
    notes: [],
    outlines: [],
    bookmarks: [],
    preferences: []
  };
  let bucket = null;
  let record = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.indexOf("- format: ") === 0) snapshot.format = Number(line.slice(10).trim());
    if (line.indexOf("- exportedAt: ") === 0 && !record) snapshot.exportedAt = line.slice(14).trim();
    if (line === "## Preferences") bucket = "preferences";
    else if (line === "## Sessions") bucket = "sessions";
    else if (line === "## Notes") bucket = "notes";
    else if (line === "## Outlines") bucket = "outlines";
    else if (line === "## Bookmarks") bucket = "bookmarks";
    const heading = /^### (?:Preference|Session|Note|Outline|Bookmark) (\S+)\s*$/.exec(line);
    if (heading) {
      record = { id: heading[1] };
      if (bucket) snapshot[bucket].push(record);
      continue;
    }
    if (!record) continue;
    const field = /^- ([A-Za-z0-9]+): (.*)$/.exec(line);
    if (field) {
      record[field[1]] = coerceField(field[1], field[2]);
      continue;
    }
    const fence = /^(```+)text$/.exec(line);
    const named = /^#### ([A-Za-z0-9]+)$/.exec(line);
    if (named && i + 1 < lines.length) {
      const opener = /^(```+)text$/.exec(lines[i + 1]);
      if (!opener) continue;
      const mark = opener[1];
      const buf = [];
      i += 2;
      while (i < lines.length && lines[i] !== mark) {
        buf.push(lines[i]);
        i += 1;
      }
      record[named[1]] = buf.join("\n");
      continue;
    }
    if (fence) continue;
  }
  if (Number(snapshot.format) !== VAULT_FORMAT) {
    throw new Error("This file is not a JW Study Companion vault export.");
  }
  snapshot.preferences = snapshot.preferences.map((row) => normalizePreferences(row));
  return snapshot;
}

function coerceField(key, value) {
  if (key === "fontScale") return clampScale(value);
  if (key === "highContrast" || key === "drawersSet") return value === "true";
  if (key === "drawers" || key === "draft") {
    try {
      return JSON.parse(value);
    } catch (error) {
      return key === "drawers" ? {} : {};
    }
  }
  return value;
}

export async function importVault(payload) {
  const snapshot = typeof payload === "string" ? parseVaultDocument(payload) : normalizeSnapshot(payload);
  const db = await openVault();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAMES, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Vault restore failed."));
    tx.onabort = () => reject(tx.error || new Error("Vault restore aborted."));
    ["sessions", "notes", "outlines", "bookmarks"].forEach((name) => {
      const store = tx.objectStore(name);
      snapshot[name].forEach((row) => {
        if (row && row.id) store.put(row);
      });
    });
    const prefs = tx.objectStore("preferences");
    snapshot.preferences.forEach((row) => {
      if (row && row.id) prefs.put(row);
    });
  });
  const total = snapshot.sessions.length + snapshot.notes.length + snapshot.outlines.length + snapshot.bookmarks.length + snapshot.preferences.length;
  return {
    total: total,
    sessions: snapshot.sessions.length,
    notes: snapshot.notes.length,
    outlines: snapshot.outlines.length,
    bookmarks: snapshot.bookmarks.length,
    preferences: snapshot.preferences.length
  };
}

export function downloadText(filename, mime, text) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function stampName(extension) {
  const day = new Date().toISOString().slice(0, 10);
  return "jw-study-vault-" + day + extension;
}
