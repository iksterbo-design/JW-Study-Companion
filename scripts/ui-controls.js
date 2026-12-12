/**
 * Study desk controls: font scale, contrast, drawers, fold layout,
 * debounced vault autosave, and the outline session.
 */

import {
  DRAFT_NOTE_ID,
  clampScale,
  createId,
  deleteRecord,
  downloadText,
  getAll,
  getRecord,
  importVault,
  loadPreferences,
  putRecord,
  savePreferences,
  exportSnapshot,
  serializeVaultJson,
  serializeVaultMarkdown,
  stampName
} from "./db-vault.js";
import { probeTelemetry, streamOutline } from "./ai-bridge.js";
import { createOutlineRenderer } from "./stream-renderer.js";

const LOCAL_KEY = "jw-study-prefs";

const SCRIPTURES = [
  { id: "s0", reference: "Matthew 22:37", text: "Jesus said: Love Jehovah your God with all your heart, with all your soul, and with all your mind.", topic: "Love God", note: "The greatest commandment." },
  { id: "s1", reference: "Philippians 4:13", text: "I can do all things through the one who gives me power.", topic: "Strength", note: "Enabling for all things through Christ." },
  { id: "s2", reference: "Isaiah 41:10", text: "Do not fear, for I am with you; do not anxiously worry, for I am your God. I will strengthen you.", topic: "God's Presence", note: "God's promise of strength to those who trust in Him." },
  { id: "s3", reference: "John 14:27", text: "Peace I leave with you; my own peace I give to you.", topic: "Peace", note: "A special peace that the world cannot give or take away." },
  { id: "s4", reference: "Romans 8:28", text: "We know that all things work together for good to them that love God.", topic: "God's Purpose", note: "Sweeping promise for those who love God." },
  { id: "s5", reference: "1 John 4:8", text: "God is love.", topic: "God's Nature", note: "The essence of God revealed through love." },
  { id: "s6", reference: "Psalm 23:1", text: "Jehovah is my Shepherd; I will not lack anything.", topic: "God's Care", note: "Trusting Jehovah as your Shepherd." },
  { id: "s7", reference: "Colossians 3:23", text: "What you are doing, do with full personal respect, as something done to Jehovah.", topic: "Wholehearted Service", note: "Doing everything to Jehovah's approval." },
  { id: "s8", reference: "2 Thessalonians 3:3", text: "But the God of loyal love is faithful, and he will definitely strengthen you and keep you from the wicked one.", topic: "Protection", note: "God's faithful protection from the wicked one." },
  { id: "s9", reference: "Titus 2:7", text: "In all respects show yourself to be a model of fine conduct.", topic: "Good Example", note: "Showing integrity in all things." }
];

const DAILY_TEXTS = [
  { reference: "Matthew 22:37", text: "Love Jehovah your God with all your heart", theme: "Loving God", angle: "Love point" },
  { reference: "Proverbs 31:8", text: "Speak up for those who cannot speak", theme: "Justice", angle: "Practical application" },
  { reference: "Philippians 4:4", text: "Be completely happy", theme: "Joy", angle: "Encouragement" },
  { reference: "Colossians 3:10", text: "Put on the new personality", theme: "Renewal", angle: "Spiritual growth" },
  { reference: "Philippians 4:6", text: "Do not be anxious about anything", theme: "Peace", angle: "Daily peace" }
];

const LIBRARY = [
  ["wts-sept-2026", "THE WATCHTOWER—STUDY EDITION September 2026", "Watchtower", "The September 2026 study edition with timely topics for Christian living.", "https://www.jw.org/en/publications/"],
  ["wts-jan-2027", "THE WATCHTOWER—STUDY EDITION January 2027", "Watchtower", "The January 2027 study edition for spiritual growth.", "https://www.jw.org/en/publications/"],
  ["loneliness-2026", "What You Can Do About Loneliness", "Awake!", "How to combat loneliness through faith and community.", "https://www.jw.org/en/publications/"],
  ["enjoy-life-forever", "Enjoy Life Forever!—Introductory Bible Lessons", "Bible Lessons", "Simple, clear lessons for anyone wanting to learn about the Bible.", "https://www.jw.org/en/publications/"],
  ["scriptures-for-living", "Scriptures for Christian Living", "Scriptures", "Daily Bible verses and applications for Christian living.", "https://www.jw.org/en/publications/"],
  ["examining-scriptures-2026", "Examining the Scriptures Daily—2026", "Daily Study", "A year-long daily Bible reading schedule with commentary.", "https://www.jw.org/en/publications/"],
  ["circuit-assembly-2026", "2026-2027 Circuit Assembly Program", "Assembly Program", "Program guides for circuit overseers and assemblies.", "https://www.jw.org/en/publications/"],
  ["bible-teachings", "Bible Teachings & Bible Study Topics", "Bible Teachings", "Answers to life's most difficult questions from the Bible.", "https://www.jw.org/en/bible-teachings/"],
  ["bible-giving", "What Does the Bible Say About Giving?", "Money & Giving", "What kind of giving is pleasing to God — sacrificial or showy?", "https://www.jw.org/en/bible-teachings/"],
  ["peace-happiness", "How Can the Bible Help You? — Peace and Happiness", "Life Issues", "Bible helps for daily pressures, emotional distress, and finding purpose.", "https://www.jw.org/en/bible-teachings/"],
  ["faith-god", "Faith in God", "Faith", "How faith gives stability and reliable hope.", "https://www.jw.org/en/bible-teachings/"],
  ["marriage-family", "How the Bible Helps Marriage and Family", "Marriage", "Strengthening family relationships with Bible principles.", "https://www.jw.org/en/bible-teachings/"],
  ["help-teens", "Bible Help for Teens and Young Adults", "Youth", "Bible helps for teenagers facing life's challenges.", "https://www.jw.org/en/bible-teachings/"],
  ["videos-children", "Videos and Activities for Children", "Children", "Fun learning activities teaching spiritual values to children.", "https://www.jw.org/en/bible-teachings/"],
  ["who-we-are", "Who Are We? — Jehovah's Witnesses", "About Us", "We are united by common goals: honoring Jehovah and helping others learn about God's Kingdom.", "https://www.jw.org/en/jehovahs-witnesses/who-are-we/"]
];

export function foldMode(width) {
  const size = Number(width);
  const w = Number.isFinite(size) ? size : 1280;
  if (w <= 480) return "cover";
  if (w < 1100) return "unfolded";
  return "desktop";
}

export function dayNumber(date) {
  const d = date instanceof Date ? date : new Date();
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

export function pickByDay(list, date) {
  if (!list || !list.length) return null;
  const index = ((dayNumber(date) % list.length) + list.length) % list.length;
  return list[index];
}

export function drawerDefaults(mode) {
  if (mode === "cover") return { outline: false, notes: false, vault: false };
  if (mode === "unfolded") return { outline: true, notes: false, vault: false };
  return { outline: true, notes: true, vault: true };
}

function boot() {
  const els = mapElements();
  const renderer = createOutlineRenderer(els.outline);
  const state = {
    renderer: renderer,
    active: pickByDay(SCRIPTURES, new Date()),
    today: pickByDay(SCRIPTURES, new Date()),
    drawersTouched: false,
    drawersSet: false,
    draftDirty: false,
    noteDirty: false,
    editingNoteId: DRAFT_NOTE_ID,
    runToken: 0,
    cancelOutline: false,
    lastProbe: null,
    probeFlight: null,
    lastSavedDraft: ""
  };

  renderStatic(els, state);
  applyLocal(els, state);
  bind(els, state, renderer);
  classifyFold(els, state);
  window.addEventListener("resize", function () { classifyFold(els, state); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", function () { classifyFold(els, state); });
  registerWorker(els);
  refreshTelemetry(els, state);
  setInterval(function () { refreshTelemetry(els, state); }, 30000);
  window.addEventListener("focus", function () { refreshTelemetry(els, state); });
  restoreVault(els, state);
}

function mapElements() {
  const ids = [
    "telemetry", "font-dec", "font-readout", "font-inc", "contrast", "today-label",
    "reading-ref", "reading-text", "reading-topic", "daily-text", "week", "reference",
    "engine", "prompt", "outline-btn", "abort-btn", "retry-btn", "bookmark-btn",
    "today-btn", "outline", "status", "save-state", "toc", "saved-outlines",
    "note-input", "keep-note", "new-note", "note-list", "scripture-list",
    "bookmark-list", "library-filter", "library-list", "export-json", "export-md",
    "import-file", "study-main"
  ];
  const els = {};
  ids.forEach(function (id) { els[id.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); })] = document.getElementById(id); });
  return els;
}

function renderStatic(els, state) {
  const today = new Date();
  setText(els.todayLabel, new Intl.DateTimeFormat("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).format(today));
  const daily = pickByDay(DAILY_TEXTS, today);
  setText(els.dailyText, "Daily text · " + daily.reference + " · " + daily.theme + " — " + daily.text);
  showPassage(els, state, state.today, true);
  renderWeek(els, state, today);
  renderScriptureList(els, state);
  renderLibrary(els);
  setDisabled(els.abortBtn, true);
  setDisabled(els.retryBtn, true);
}

function renderWeek(els, state, today) {
  els.week.replaceChildren();
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const entry = pickByDay(SCRIPTURES, date);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ctrl chip";
    button.dataset.scriptureId = entry.id;
    button.textContent = (i === 0 ? "Today" : date.toLocaleDateString("en-GB", { weekday: "short" })) + " " + entry.reference;
    if (i === 0) button.setAttribute("aria-current", "date");
    button.addEventListener("click", function () { showPassage(els, state, entry, false); scheduleDraft(els, state); });
    els.week.appendChild(button);
  }
}

function renderScriptureList(els, state) {
  els.scriptureList.replaceChildren();
  SCRIPTURES.forEach(function (entry) {
    const row = document.createElement("li");
    row.className = "record-row";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "linkish";
    button.dataset.scriptureId = entry.id;
    button.textContent = entry.reference + " · " + entry.topic;
    button.addEventListener("click", function () { showPassage(els, state, entry, false); scheduleDraft(els, state); });
    row.appendChild(button);
    els.scriptureList.appendChild(row);
  });
}

function renderLibrary(els) {
  els.libraryList.replaceChildren();
  LIBRARY.forEach(function (item) {
    const row = document.createElement("li");
    row.className = "library-row";
    row.dataset.search = (item[1] + " " + item[2] + " " + item[3]).toLowerCase();
    const title = document.createElement("strong");
    title.textContent = item[1];
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = item[2] + " — " + item[3];
    row.appendChild(title);
    row.appendChild(meta);
    const href = safeHttpUrl(item[4]);
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open publication page";
      row.appendChild(link);
    }
    els.libraryList.appendChild(row);
  });
}

function showPassage(els, state, entry, fillEmptyOnly) {
  if (!entry) return;
  state.active = entry;
  setText(els.readingRef, entry.reference);
  setText(els.readingText, entry.text);
  setText(els.readingTopic, entry.topic + " · " + entry.note);
  if (!fillEmptyOnly || !els.reference.value) els.reference.value = entry.reference;
  document.querySelectorAll("[data-scripture-id]").forEach(function (node) {
    if (node.dataset.scriptureId === entry.id) node.setAttribute("aria-pressed", "true");
    else node.removeAttribute("aria-pressed");
  });
}

function applyLocal(els, state) {
  const local = readLocal();
  const scale = local && local.fontScale != null ? clampScale(local.fontScale) : currentScale();
  applyScale(els, scale, false);
  applyContrast(els, !!(local && local.highContrast), false);
  if (local && local.engine && els.engine.querySelector('option[value="' + local.engine + '"]')) {
    els.engine.value = local.engine;
  }
  if (local && local.drawersSet && local.drawers) {
    state.drawersSet = true;
    applyDrawerMap(local.drawers);
  }
  if (local && local.draft) {
    if (local.draft.prompt) els.prompt.value = local.draft.prompt;
    if (local.draft.reference) els.reference.value = local.draft.reference;
    const match = SCRIPTURES.filter(function (entry) { return entry.id === local.draft.scriptureId; })[0];
    if (match) showPassage(els, state, match, false);
  }
}

function bind(els, state, renderer) {
  els.fontDec.addEventListener("click", function () { stepFont(els, state, -1); });
  els.fontInc.addEventListener("click", function () { stepFont(els, state, 1); });
  els.contrast.addEventListener("click", function () {
    applyContrast(els, document.documentElement.getAttribute("data-contrast") !== "high", true);
  });
  els.engine.addEventListener("change", function () { persistLocalAndVault(state, { engine: els.engine.value }); });
  els.todayBtn.addEventListener("click", function () {
    showPassage(els, state, state.today, false);
    scheduleDraft(els, state);
  });
  els.outlineBtn.addEventListener("click", function () { startOutline(els, state, renderer); });
  els.abortBtn.addEventListener("click", function () {
    state.cancelOutline = true;
    renderer.abort();
  });
  els.retryBtn.addEventListener("click", function () { retryOutline(els, state, renderer); });
  els.bookmarkBtn.addEventListener("click", function () { saveBookmark(els, state); });
  els.keepNote.addEventListener("click", function () { keepNote(els, state); });
  els.newNote.addEventListener("click", function () { newNote(els, state); });
  els.exportJson.addEventListener("click", function () { exportBackup(els, "json"); });
  els.exportMd.addEventListener("click", function () { exportBackup(els, "md"); });
  els.importFile.addEventListener("change", function () { restoreBackup(els, state); });
  els.libraryFilter.addEventListener("input", function () { filterLibrary(els); });
  els.prompt.addEventListener("input", function () { state.draftDirty = true; scheduleDraft(els, state); });
  els.reference.addEventListener("input", function () { state.draftDirty = true; scheduleDraft(els, state); });
  els.noteInput.addEventListener("input", function () { state.noteDirty = true; scheduleDraft(els, state); });
  document.querySelectorAll("details[data-drawer]").forEach(function (drawer) {
    drawer.addEventListener("toggle", function () {
      state.drawersTouched = true;
      persistLocalAndVault(state, { drawers: currentDrawers(), drawersSet: true });
    });
  });
  document.addEventListener("keydown", function (event) { onKey(event, els, state, renderer); });
}

function onKey(event, els, state, renderer) {
  const alt = event.altKey;
  const primary = event.ctrlKey || event.metaKey;
  if (alt && (event.key === "-" || event.key === "_")) { event.preventDefault(); stepFont(els, state, -1); }
  else if (alt && (event.key === "=" || event.key === "+")) { event.preventDefault(); stepFont(els, state, 1); }
  else if (alt && event.key.toLowerCase() === "h" && !event.ctrlKey && !event.metaKey) { event.preventDefault(); els.contrast.click(); }
  else if (alt && event.key === "1") { event.preventDefault(); toggleDrawer(state, "outline"); }
  else if (alt && event.key === "2") { event.preventDefault(); toggleDrawer(state, "notes"); }
  else if (alt && event.key === "3") { event.preventDefault(); toggleDrawer(state, "vault"); }
  else if (alt && event.key.toLowerCase() === "r" && !primary) { event.preventDefault(); retryOutline(els, state, renderer); }
  else if (alt && event.key.toLowerCase() === "s" && !primary) { event.preventDefault(); flushDraft(els, state); }
  else if (primary && event.key === "Enter") { event.preventDefault(); startOutline(els, state, renderer); }
  else if (event.key === "Escape" && renderer.isRunning()) { event.preventDefault(); renderer.abort(); }
}

function stepFont(els, state, delta) {
  const next = Math.min(16, Math.max(9, scaleTenths(els) + delta));
  applyScale(els, next / 10, true);
  state.drawersTouched = state.drawersTouched;
}

function applyScale(els, scale, persist) {
  const value = clampScale(scale);
  document.documentElement.style.setProperty("--font-scale", String(value));
  const label = String(Math.round(value * 100)) + "%";
  setText(els.fontReadout, label);
  setDisabled(els.fontDec, value <= 0.9);
  setDisabled(els.fontInc, value >= 1.6);
  if (persist) persistLocalAndVault(null, { fontScale: value });
}

function currentScale() {
  const raw = document.documentElement.style.getPropertyValue("--font-scale")
    || getComputedStyle(document.documentElement).getPropertyValue("--font-scale");
  return clampScale(raw || 1);
}

function scaleTenths() {
  return Math.round(currentScale() * 10);
}

function applyContrast(els, on, persist) {
  if (on) document.documentElement.setAttribute("data-contrast", "high");
  else document.documentElement.removeAttribute("data-contrast");
  if (els.contrast.getAttribute("aria-pressed") !== (on ? "true" : "false")) {
    els.contrast.setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (persist) persistLocalAndVault(null, { highContrast: on });
}

function classifyFold(els, state) {
  const next = foldMode(window.innerWidth);
  const root = document.documentElement;
  if (root.dataset.fold === next) return;
  root.dataset.fold = next;
  if (!state.drawersTouched && !state.drawersSet) applyDrawerMap(drawerDefaults(next));
}

function applyDrawerMap(drawers) {
  document.querySelectorAll("details[data-drawer]").forEach(function (drawer) {
    const name = drawer.getAttribute("data-drawer");
    const open = !!(drawers && drawers[name]);
    if (drawer.open !== open) drawer.open = open;
  });
}

function toggleDrawer(state, name) {
  const drawer = document.querySelector('details[data-drawer="' + name + '"]');
  if (!drawer) return;
  drawer.open = !drawer.open;
  state.drawersTouched = true;
  persistLocalAndVault(state, { drawers: currentDrawers(), drawersSet: true });
}

function currentDrawers() {
  const drawers = { outline: false, notes: false, vault: false };
  document.querySelectorAll("details[data-drawer]").forEach(function (drawer) {
    drawers[drawer.getAttribute("data-drawer")] = drawer.open;
  });
  return drawers;
}

const scheduleDraft = debounce(function (els, state) { flushDraft(els, state); }, 300);

async function flushDraft(els, state) {
  const draft = {
    reference: els.reference.value,
    topic: state.active ? state.active.topic : "",
    scriptureText: state.active ? state.active.text : "",
    prompt: els.prompt.value,
    scriptureId: state.active ? state.active.id : ""
  };
  const signature = JSON.stringify(draft) + "\n" + els.noteInput.value + "\n" + state.editingNoteId;
  if (signature === state.lastSavedDraft) return;
  state.lastSavedDraft = signature;
  const local = readLocal() || {};
  local.draft = draft;
  local.fontScale = currentScale();
  local.highContrast = document.documentElement.getAttribute("data-contrast") === "high";
  local.engine = els.engine.value;
  local.drawers = currentDrawers();
  local.drawersSet = state.drawersSet || state.drawersTouched;
  writeLocal(local);
  try {
    await queuePrefs({
      draft: draft,
      fontScale: local.fontScale,
      highContrast: local.highContrast,
      engine: local.engine,
      drawers: local.drawers,
      drawersSet: local.drawersSet
    });
    const now = new Date().toISOString();
    const existing = await getRecord("notes", state.editingNoteId);
    await putRecord("notes", {
      id: state.editingNoteId,
      sessionId: state.editingNoteId === DRAFT_NOTE_ID ? "draft" : "note",
      body: els.noteInput.value,
      createdAt: existing && existing.createdAt ? existing.createdAt : now,
      updatedAt: now
    });
    setText(els.saveState, "Saved " + now.slice(11, 16));
  } catch (error) {
    setText(els.saveState, "Save failed");
  }
}

function persistLocalAndVault(state, partial) {
  const local = readLocal() || {};
  Object.keys(partial).forEach(function (key) { local[key] = partial[key]; });
  if (partial.fontScale == null) local.fontScale = currentScale();
  if (partial.highContrast == null) local.highContrast = document.documentElement.getAttribute("data-contrast") === "high";
  writeLocal(local);
  queuePrefs(partial);
  if (state && partial.drawersSet) state.drawersSet = true;
}

let prefChain = Promise.resolve();

function queuePrefs(partial) {
  prefChain = prefChain.then(function () {
    return savePreferences(partial);
  }, function () {
    return savePreferences(partial);
  });
  return prefChain;
}

async function restoreVault(els, state) {
  try {
    const prefs = await loadPreferences();
    if (prefs && !state.draftDirty && !state.noteDirty) {
      applyScale(els, prefs.fontScale, false);
      applyContrast(els, prefs.highContrast, false);
      if (els.engine.querySelector('option[value="' + prefs.engine + '"]')) els.engine.value = prefs.engine;
      if (prefs.drawersSet) {
        state.drawersSet = true;
        applyDrawerMap(prefs.drawers);
      }
      if (prefs.draft && prefs.draft.prompt && !els.prompt.value) els.prompt.value = prefs.draft.prompt;
      if (prefs.draft && prefs.draft.reference && !state.draftDirty) els.reference.value = prefs.draft.reference || els.reference.value;
    }
    const note = await getRecord("notes", DRAFT_NOTE_ID);
    if (note && note.body && !state.noteDirty && !els.noteInput.value) els.noteInput.value = note.body;
    await paintLists(els, state);
  } catch (error) {
    setText(els.saveState, "Vault unavailable");
  }
}

async function paintLists(els, state) {
  const [notes, outlines, bookmarks] = await Promise.all([getAll("notes"), getAll("outlines"), getAll("bookmarks")]);
  fillRecords(els.noteList, sortDesc(notes), function (row) { return noteRow(els, state, row); });
  fillRecords(els.savedOutlines, sortDesc(outlines), function (row) { return outlineRow(els, state, row); });
  fillRecords(els.bookmarkList, sortDesc(bookmarks), function (row) { return bookmarkRow(els, state, row); });
}

function fillRecords(list, rows, builder) {
  list.replaceChildren();
  rows.forEach(function (row) { list.appendChild(builder(row)); });
}

function noteRow(els, state, row) {
  const item = document.createElement("li");
  item.className = "record-row";
  item.dataset.id = row.id;
  const open = document.createElement("button");
  open.type = "button";
  open.className = "linkish";
  const preview = oneLine(row.body || "Empty note");
  open.textContent = (row.id === DRAFT_NOTE_ID ? "Draft · " : "") + clip(preview, 72);
  open.addEventListener("click", function () {
    state.editingNoteId = row.id;
    els.noteInput.value = row.body || "";
    state.noteDirty = false;
    setText(els.saveState, "Note open");
  });
  item.appendChild(open);
  item.appendChild(removeButton(function () { removeNote(els, state, row.id); }));
  return item;
}

function outlineRow(els, state, row) {
  const item = document.createElement("li");
  item.className = "record-row";
  item.dataset.id = row.id;
  const open = document.createElement("button");
  open.type = "button";
  open.className = "linkish";
  open.textContent = clip(oneLine(row.reference || row.prompt || "Outline"), 64);
  open.addEventListener("click", async function () {
    const renderer = state.renderer;
    if (!renderer || !renderer.show(row.markdown || "")) {
      setStatus(els, "Finish the current outline before opening a saved one.");
      return;
    }
    if (row.reference) els.reference.value = row.reference;
    if (row.prompt) els.prompt.value = row.prompt;
    syncToc(els, row.markdown || "");
    setStatus(els, "Saved outline opened.");
  });
  item.appendChild(open);
  item.appendChild(removeButton(function () { removeStored(els, state, "outlines", row.id, els.savedOutlines); }));
  return item;
}

function bookmarkRow(els, state, row) {
  const item = document.createElement("li");
  item.className = "record-row";
  item.dataset.id = row.id;
  const open = document.createElement("button");
  open.type = "button";
  open.className = "linkish";
  open.textContent = clip(oneLine((row.reference || "Bookmark") + " · " + (row.label || "")), 64);
  open.addEventListener("click", function () {
    const match = SCRIPTURES.filter(function (entry) { return entry.reference === row.reference; })[0];
    if (match) showPassage(els, state, match, false);
    else {
      els.reference.value = row.reference || "";
      setText(els.readingRef, row.reference || "Bookmark");
      setText(els.readingText, row.excerpt || "");
    }
  });
  item.appendChild(open);
  item.appendChild(removeButton(function () { removeStored(els, state, "bookmarks", row.id, els.bookmarkList); }));
  return item;
}

function removeButton(onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ctrl";
  button.textContent = "Remove";
  button.addEventListener("click", onClick);
  return button;
}

async function removeNote(els, state, id) {
  await deleteRecord("notes", id);
  if (state.editingNoteId === id) {
    state.editingNoteId = DRAFT_NOTE_ID;
    els.noteInput.value = "";
  }
  await paintLists(els, state);
  setStatus(els, "Note removed.");
}

async function removeStored(els, state, store, id, list) {
  await deleteRecord(store, id);
  const node = list.querySelector('[data-id="' + cssEscape(id) + '"]');
  if (node) node.remove();
  else await paintLists(els, state);
  setStatus(els, "Removed from the vault.");
}

function cssEscape(value) {
  if (window.CSS && CSS.escape) return CSS.escape(value);
  return String(value).replace(/"/g, "");
}

async function keepNote(els, state) {
  const body = els.noteInput.value.trim();
  if (!body) {
    setStatus(els, "Write a note before keeping it.");
    return;
  }
  state.editingNoteId = createId("note");
  state.noteDirty = true;
  state.lastSavedDraft = "";
  await flushDraft(els, state);
  await paintLists(els, state);
  setStatus(els, "Note kept in the vault.");
}

async function newNote(els, state) {
  state.editingNoteId = DRAFT_NOTE_ID;
  els.noteInput.value = "";
  state.noteDirty = true;
  state.lastSavedDraft = "";
  await flushDraft(els, state);
  setStatus(els, "New note ready.");
}

async function saveBookmark(els, state) {
  const reference = els.reference.value.trim() || (state.active && state.active.reference) || "Study bookmark";
  const now = new Date().toISOString();
  const row = {
    id: createId("bookmark"),
    reference: reference,
    label: state.active ? state.active.topic : "Study",
    excerpt: state.active ? state.active.text : els.prompt.value.trim(),
    createdAt: now,
    updatedAt: now
  };
  await putRecord("bookmarks", row);
  els.bookmarkList.prepend(bookmarkRow(els, state, row));
  setStatus(els, "Bookmarked " + reference + ".");
}

async function startOutline(els, state, renderer) {
  const token = ++state.runToken;
  state.cancelOutline = false;
  const prompt = els.prompt.value.trim() || ("What does " + (els.reference.value.trim() || "this passage") + " ask of a careful reader?");
  if (els.prompt.value.trim() !== prompt) els.prompt.value = prompt;
  setRunning(els, true);
  setStatus(els, "Writing the outline…");
  const probe = await refreshTelemetry(els, state);
  if (token !== state.runToken) return;
  if (state.cancelOutline) {
    setRunning(els, false);
    setStatus(els, "Outline stopped.");
    return;
  }
  const request = {
    engine: els.engine.value,
    reference: els.reference.value.trim() || (state.active && state.active.reference) || "",
    topic: state.active ? state.active.topic : "",
    scriptureText: state.active ? state.active.text : "",
    prompt: prompt,
    note: els.noteInput.value.trim(),
    probe: probe
  };
  const result = await renderer.start(request, streamOutline);
  if (!result || token !== state.runToken) return;
  setRunning(els, false);
  setDisabled(els.retryBtn, !renderer.getLastRequest());
  setStatus(els, result.detail || "Outline ready.");
  if (!result.aborted) syncToc(els, renderer.getBuffer());
  if (renderer.getBuffer().trim()) await storeOutline(els, state, request, renderer.getBuffer(), result);
}

async function retryOutline(els, state, renderer) {
  if (!renderer.getLastRequest()) {
    setStatus(els, "Nothing to retry yet.");
    return;
  }
  const last = renderer.getLastRequest();
  els.reference.value = last.reference || els.reference.value;
  els.prompt.value = last.prompt || els.prompt.value;
  if (last.engine) els.engine.value = last.engine;
  await startOutline(els, state, renderer);
}

async function storeOutline(els, state, request, markdown, result) {
  const now = new Date().toISOString();
  const outlineId = createId("outline");
  const sessionId = createId("session");
  await putRecord("outlines", {
    id: outlineId,
    sessionId: sessionId,
    reference: request.reference,
    topic: request.topic,
    prompt: request.prompt,
    source: result.source || "offline",
    markdown: markdown,
    createdAt: now,
    updatedAt: now
  });
  await putRecord("sessions", {
    id: sessionId,
    title: (request.reference || "Study") + " — " + (request.topic || "outline"),
    reference: request.reference,
    topic: request.topic,
    prompt: request.prompt,
    outlineId: outlineId,
    noteId: state.editingNoteId,
    source: result.source || "offline",
    createdAt: now,
    updatedAt: now
  });
  els.savedOutlines.prepend(outlineRow(els, state, {
    id: outlineId,
    reference: request.reference,
    prompt: request.prompt,
    markdown: markdown
  }));
}

function syncToc(els, markdown) {
  const list = [];
  String(markdown || "").split(/\n/).forEach(function (line) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (!match) return;
    list.push({ level: match[1].length, text: match[2].replace(/[_*]/g, ""), id: "outline-h-" + list.length });
  });
  const signature = list.map(function (item) { return item.id + item.text; }).join("|");
  if (els.toc.dataset.signature === signature) return;
  els.toc.dataset.signature = signature;
  els.toc.replaceChildren();
  list.forEach(function (item) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = item.level >= 3 ? "depth-3" : "";
    button.textContent = item.text;
    button.addEventListener("click", function () {
      const target = document.getElementById(item.id);
      if (target) target.scrollIntoView({ block: "nearest" });
    });
    li.appendChild(button);
    els.toc.appendChild(li);
  });
}

function setRunning(els, running) {
  setDisabled(els.abortBtn, !running);
  setDisabled(els.outlineBtn, running);
  if (running) els.studyMain.setAttribute("data-running", "true");
  else els.studyMain.removeAttribute("data-running");
}

async function refreshTelemetry(els, state) {
  if (state.probeFlight) return state.probeFlight;
  state.probeFlight = probeTelemetry().then(function (probe) {
    state.lastProbe = probe;
    const line = "Ollama " + probeLabel(probe.ollama) + " · Hermes " + probeLabel(probe.hermes) + " · Desk local";
    setText(els.telemetry, line);
    return probe;
  }).catch(function () {
    const line = "Ollama unreachable · Hermes unreachable · Desk local";
    setText(els.telemetry, line);
    return { ollama: "unreachable", hermes: "unreachable", checkedAt: Date.now() };
  }).finally(function () {
    state.probeFlight = null;
  });
  return state.probeFlight;
}

function probeLabel(value) {
  if (value === "ready") return "ready";
  if (value === "model-missing") return "no model";
  if (value === "timeout") return "timeout";
  if (value === "offline") return "offline";
  return "unreachable";
}

async function exportBackup(els, kind) {
  const snapshot = await exportSnapshot();
  if (kind === "md") {
    downloadText(stampName(".md"), "text/markdown;charset=utf-8", serializeVaultMarkdown(snapshot));
    setStatus(els, "Markdown backup downloaded.");
    return;
  }
  downloadText(stampName(".json"), "application/json", serializeVaultJson(snapshot));
  setStatus(els, "JSON backup downloaded.");
}

async function restoreBackup(els, state) {
  const file = els.importFile.files && els.importFile.files[0];
  els.importFile.value = "";
  if (!file) return;
  try {
    const counts = await importVault(await file.text());
    state.draftDirty = false;
    state.noteDirty = false;
    state.lastSavedDraft = "";
    await restoreVault(els, state);
    setStatus(els, "Restored " + counts.total + " vault records.");
  } catch (error) {
    setStatus(els, error && error.message ? error.message : "The vault file could not be restored.");
  }
}

function filterLibrary(els) {
  const query = els.libraryFilter.value.trim().toLowerCase();
  els.libraryList.querySelectorAll(".library-row").forEach(function (row) {
    const show = !query || row.dataset.search.indexOf(query) !== -1;
    if (row.hidden !== !show) row.hidden = !show;
  });
}

function registerWorker(els) {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {
    setText(els.saveState, "Offline cache unavailable");
  });
}

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
  } catch (error) {
    return null;
  }
}

function writeLocal(value) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(value));
}

function debounce(fn, wait) {
  let timer = 0;
  return function () {
    const args = arguments;
    clearTimeout(timer);
    timer = setTimeout(function () { fn.apply(null, args); }, wait);
  };
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function setStatus(els, text) {
  setText(els.status, text);
}

function setDisabled(el, value) {
  if (el && el.disabled !== value) el.disabled = value;
}

function sortDesc(rows) {
  return rows.slice().sort(function (a, b) {
    return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
  });
}

function oneLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function clip(value, max) {
  if (value.length <= max) return value;
  return value.slice(0, max - 1).trim() + "…";
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.href;
  } catch (error) {
    return "";
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
