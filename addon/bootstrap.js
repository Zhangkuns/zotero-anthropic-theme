/* global Services, Zotero, ChromeUtils, Components */

const THEME_SHEET_PATH = "content/theme.css";

const READER_PRESETS = [
  {
    id: "anthropic-ivory",
    label: "Anthropic Ivory",
    background: "#faf9f5",
    foreground: "#141413",
  },
  {
    id: "anthropic-slate",
    label: "Anthropic Slate",
    background: "#141413",
    foreground: "#e8e6dc",
  },
];

let registeredURI = null;

function getServices() {
  if (typeof Services !== "undefined") return Services;
  return ChromeUtils.importESModule("resource://gre/modules/Services.sys.mjs")
    .Services;
}

function getStyleSheetService() {
  return Components.classes[
    "@mozilla.org/content/style-sheet-service;1"
  ].getService(Components.interfaces.nsIStyleSheetService);
}

function registerSheet(rootURI) {
  const services = getServices();
  const sss = getStyleSheetService();
  const uri = services.io.newURI(rootURI + THEME_SHEET_PATH);
  if (!sss.sheetRegistered(uri, sss.USER_SHEET)) {
    sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
  }
  registeredURI = uri;
}

function unregisterSheet() {
  if (!registeredURI) return;
  try {
    const sss = getStyleSheetService();
    if (sss.sheetRegistered(registeredURI, sss.USER_SHEET)) {
      sss.unregisterSheet(registeredURI, sss.USER_SHEET);
    }
  } catch (err) {
    Zotero.logError(err);
  } finally {
    registeredURI = null;
  }
}

async function ensureReaderThemes() {
  try {
    if (typeof Zotero === "undefined") return;
    if (Zotero.initializationPromise) {
      await Zotero.initializationPromise;
    }
    if (
      Zotero.SyncedSettings &&
      Zotero.Libraries &&
      typeof Zotero.Libraries.userLibraryID === "number"
    ) {
      const libID = Zotero.Libraries.userLibraryID;
      const existing = Zotero.SyncedSettings.get(libID, "readerCustomThemes");
      const list = Array.isArray(existing) ? [...existing] : [];
      let changed = false;
      for (const preset of READER_PRESETS) {
        const idx = list.findIndex((t) => t && t.id === preset.id);
        if (idx === -1) {
          list.push({ ...preset });
          changed = true;
        } else if (
          list[idx].background !== preset.background ||
          list[idx].foreground !== preset.foreground ||
          list[idx].label !== preset.label
        ) {
          list[idx] = { ...list[idx], ...preset };
          changed = true;
        }
      }
      if (changed) {
        await Zotero.SyncedSettings.set(libID, "readerCustomThemes", list);
      }
      return;
    }
    if (Zotero.Prefs) {
      let list = [];
      try {
        const raw = Zotero.Prefs.get("reader.customThemes", true);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = parsed;
        }
      } catch (_err) {
        list = [];
      }
      let changed = false;
      for (const preset of READER_PRESETS) {
        if (!list.some((t) => t && t.id === preset.id)) {
          list.push({ ...preset });
          changed = true;
        }
      }
      if (changed) {
        Zotero.Prefs.set("reader.customThemes", JSON.stringify(list), true);
      }
    }
  } catch (err) {
    if (typeof Zotero !== "undefined" && Zotero.logError) {
      Zotero.logError(err);
    }
  }
}

async function removeReaderThemes() {
  try {
    if (typeof Zotero === "undefined") return;
    const ids = new Set(READER_PRESETS.map((p) => p.id));
    if (
      Zotero.SyncedSettings &&
      Zotero.Libraries &&
      typeof Zotero.Libraries.userLibraryID === "number"
    ) {
      const libID = Zotero.Libraries.userLibraryID;
      const existing = Zotero.SyncedSettings.get(libID, "readerCustomThemes");
      if (Array.isArray(existing)) {
        const filtered = existing.filter((t) => !t || !ids.has(t.id));
        if (filtered.length !== existing.length) {
          await Zotero.SyncedSettings.set(
            libID,
            "readerCustomThemes",
            filtered,
          );
        }
      }
      return;
    }
    if (Zotero.Prefs) {
      const raw = Zotero.Prefs.get("reader.customThemes", true);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((t) => !t || !ids.has(t.id));
          if (filtered.length !== parsed.length) {
            Zotero.Prefs.set(
              "reader.customThemes",
              JSON.stringify(filtered),
              true,
            );
          }
        }
      }
    }
  } catch (err) {
    if (typeof Zotero !== "undefined" && Zotero.logError) {
      Zotero.logError(err);
    }
  }
}

function install() {}

function uninstall() {}

async function startup({ rootURI }) {
  registerSheet(rootURI);
  await ensureReaderThemes();
}

async function shutdown(_data, reason) {
  unregisterSheet();
  // APP_SHUTDOWN === 2 in Mozilla Add-on Manager; only remove reader presets on disable/uninstall
  if (reason !== 2) {
    await removeReaderThemes();
  }
}
