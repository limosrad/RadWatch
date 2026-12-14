const PREFERENCES_KEY = "radlit_preferences_v1";
const LEGACY_STORAGE_KEY = "radlit_v1";

let state = { folders: [], bookmarks: {}, customJournals: [], openAccessLookup: false };
let active = null;
let view = "folder";
let articles = [];
let selectedArticle = null;
const PAGE_SIZE = 25;
let currentPage = 1;

const $ = id => document.getElementById(id);

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function current() {
  return state.folders.find(f => f.id === active);
}

function normalizeFolder(folder) {
  const mapped = (Array.isArray(folder.types) ? folder.types : []).flatMap(type => {
    if (type === "Systematic Review" || type === "Meta-analysis") return ["Systematic Review / Meta-analysis"];
    if (type === "Guideline / Consensus") return ["Society Guidelines"];
    if (type === "Pictorial Review") return ["Narrative Review"];
    if (["Educational Article", "Technical Note", "Letter"].includes(type)) return ["Other / Unclassified"];
    return [type];
  });

  return {
    id: folder.id || uid(),
    kind: folder.kind === "default" ? "default" : "user",
    name: String(folder.name || "Untitled folder"),
    types: [...new Set(mapped)],
    journals: Array.isArray(folder.journals) ? folder.journals : [],
    range: String(folder.range || "30"),
    from: folder.from || "",
    to: folder.to || "",
    sort: folder.sort || "date",
    include: folder.include || "",
    exclude: folder.exclude || "",
    limit: String(Math.min(1000, Math.max(1, Number(folder.limit) || 50)))
  };
}

function normalizeJournal(journal) {
  if (!journal || typeof journal !== "object") return null;
  const name = String(journal.name || "").trim();
  const issn = String(journal.issn || "").trim().toUpperCase();
  if (!name || !/^\d{4}-\d{3}[\dX]$/.test(issn)) return null;
  return { name, issn, journalTerm: String(journal.journalTerm || `${issn}[IS]`).trim(), kind: "custom" };
}

function normalizePreferences(data) {
  if (!data || !Array.isArray(data.folders) || !data.bookmarks || typeof data.bookmarks !== "object") {
    throw new Error("Invalid preferences document");
  }
  return {
    schemaVersion: 1,
    folders: data.folders.map(normalizeFolder),
    bookmarks: data.bookmarks,
    customJournals: Array.isArray(data.customJournals) ? data.customJournals.map(normalizeJournal).filter(Boolean) : [],
    openAccessLookup: data.openAccessLookup === true,
    excludePaidArticles: data.excludePaidArticles === true
  };
}

async function loadDefaultPreferences() {
  const response = await fetch("preferences.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load defaults: HTTP ${response.status}`);
  const defaults = normalizePreferences(await response.json());
  defaults.folders.forEach(folder => { folder.kind = "default"; });
  return defaults;
}

async function restoreDefaultFolders() {
  const defaults = await loadDefaultPreferences();
  const userFolders = state.folders.filter(folder => folder.kind !== "default");
  state.folders = [...defaults.folders, ...userFolders];
  active = state.folders[0]?.id || null;
  view = "folder";
  persist();
  render();
  showStatus("Default folders restored. Your folders and bookmarks were preserved.");
}

async function resetAllPreferences() {
  const defaults = await loadDefaultPreferences();
  state = { folders: defaults.folders, bookmarks: {}, customJournals: [] };
  active = state.folders[0]?.id || null;
  view = "folder";
  persist();
  render();
  showStatus("RadWatch was reset to its original defaults.");
}

async function initializeState() {
  let stored = null;
  try {
    const currentData = localStorage.getItem(PREFERENCES_KEY);
    const legacyData = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (currentData) stored = JSON.parse(currentData);
    else if (legacyData) stored = JSON.parse(legacyData);
  } catch (error) {
    console.warn("RadWatch could not read saved preferences; loading defaults.", error);
  }

  if (stored) {
    try {
      state = normalizePreferences(stored);
      // Older preference files did not identify built-in folders. Match the
      // current defaults by their stable IDs or names during migration.
      const defaults = await loadDefaultPreferences();
      const defaultNames = new Set(defaults.folders.map(f => f.name.toLowerCase()));
      state.folders.forEach(folder => {
        if (folder.id.startsWith("default-") || defaultNames.has(folder.name.toLowerCase())) {
          folder.kind = "default";
        }
      });
      persist(); // Writes migrated legacy data using the current key and schema.
      active = state.folders[0]?.id || null;
      return;
    } catch (error) {
      console.warn("Saved RadWatch preferences were invalid; loading defaults.", error);
    }
  }

  try {
    const response = await fetch("preferences.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state = normalizePreferences(await response.json());
  } catch (error) {
    console.warn("RadWatch could not load preferences.json; using built-in defaults.", error);
    state = normalizePreferences({ folders: [{ ...defaultFolder(), id: "default-neuroradiology", kind: "default" }], bookmarks: {} });
  }

  active = state.folders[0]?.id || null;
  persist();
}

function persist() {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({
      schemaVersion: 1,
      folders: state.folders,
      bookmarks: state.bookmarks,
      customJournals: state.customJournals || [],
      openAccessLookup: state.openAccessLookup === true,
      excludePaidArticles: state.excludePaidArticles === true
    }));
  } catch (error) {
    showStatus("Could not save preferences. Browser storage may be full or unavailable.", true);
    console.error("RadWatch preferences could not be saved.", error);
  }
}
