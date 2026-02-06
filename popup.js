const STORAGE_KEYS = {
  googleKey: "google_translate_api_key",
  translationSource: "translation_source",
  targetLanguage: "target_language",
  autoSaveSubtitles: "auto_save_subtitles",
  subtitleTrackMode: "subtitle_track_mode",
  extensionPaused: "extension_paused",
};
const input = document.getElementById("googleKey");
const translationSourceSelect = document.getElementById("translationSource");
const targetLanguageSelect = document.getElementById("targetLanguage");
const subtitleTrackModeSelect = document.getElementById("subtitleTrackMode");
const autoSaveSubtitlesCheckbox = document.getElementById("autoSaveSubtitles");
const pauseExtensionBtn = document.getElementById("pauseExtension");
const googleKeySection = document.getElementById("googleKeySection");
const saveBtn = document.getElementById("save");
const status = document.getElementById("status");
const openFolderBtn = document.getElementById("openFolder");
const saveSubtitlesBtn = document.getElementById("saveSubtitles");

function showStatus(msg, isError) {
  status.textContent = msg;
  status.className = "status " + (isError ? "err" : "ok");
}

const DONATE_ADDRESS = "TLZ2miFTzLpj98ZLWz6DUc1c79xAGocHSB";
const donateAddrEl = document.getElementById("donateAddr");
if (donateAddrEl) donateAddrEl.textContent = DONATE_ADDRESS;

const donateQrEl = document.getElementById("donateQr");
if (donateQrEl) {
  donateQrEl.src = "https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=" + encodeURIComponent(DONATE_ADDRESS);
}

document.getElementById("copyDonate")?.addEventListener("click", () => {
  navigator.clipboard.writeText(DONATE_ADDRESS).then(() => {
    showStatus("Address copied to clipboard.", false);
  }).catch(() => {
    showStatus("Could not copy.", true);
  });
});

function updateGoogleKeyVisibility() {
  const source = translationSourceSelect.value;
  googleKeySection.style.display = source === "google" ? "block" : "none";
}

function updatePauseButton(paused) {
  if (!pauseExtensionBtn) return;
  pauseExtensionBtn.textContent = paused ? "Resume this extension" : "Pause this extension";
  pauseExtensionBtn.className = paused ? "btn-resume" : "btn-pause";
}

chrome.storage.local.get([
  STORAGE_KEYS.googleKey,
  STORAGE_KEYS.translationSource,
  STORAGE_KEYS.targetLanguage,
  STORAGE_KEYS.autoSaveSubtitles,
  STORAGE_KEYS.subtitleTrackMode,
  STORAGE_KEYS.extensionPaused,
], (data) => {
  input.value = data[STORAGE_KEYS.googleKey] || "";
  translationSourceSelect.value = data[STORAGE_KEYS.translationSource] || "mymemory";
  targetLanguageSelect.value = data[STORAGE_KEYS.targetLanguage] || "zh-TW";
  subtitleTrackModeSelect.value = data[STORAGE_KEYS.subtitleTrackMode] || "dual";
  autoSaveSubtitlesCheckbox.checked = data[STORAGE_KEYS.autoSaveSubtitles] === true;
  updatePauseButton(!!data[STORAGE_KEYS.extensionPaused]);
  if (input.value) input.placeholder = "Key saved (edit and save to change)";
  updateGoogleKeyVisibility();
});

translationSourceSelect.addEventListener("change", updateGoogleKeyVisibility);

saveBtn.addEventListener("click", () => {
  const key = (input.value || "").trim();
  const source = translationSourceSelect.value;
  const target = targetLanguageSelect.value;
  const autoSave = autoSaveSubtitlesCheckbox.checked;
  const trackMode = subtitleTrackModeSelect.value;
  chrome.storage.local.set({
    [STORAGE_KEYS.googleKey]: key,
    [STORAGE_KEYS.translationSource]: source,
    [STORAGE_KEYS.targetLanguage]: target,
    [STORAGE_KEYS.autoSaveSubtitles]: autoSave,
    [STORAGE_KEYS.subtitleTrackMode]: trackMode,
  }, () => {
    const names = { mymemory: "MyMemory", libretranslate: "LibreTranslate", lingva: "Lingva", google: "Google" };
    showStatus("Saved. " + (names[source] || source) + " → " + target + ".", false);
  });
});

pauseExtensionBtn.addEventListener("click", () => {
  chrome.storage.local.get(STORAGE_KEYS.extensionPaused, (data) => {
    const next = !data[STORAGE_KEYS.extensionPaused];
    chrome.storage.local.set({ [STORAGE_KEYS.extensionPaused]: next }, () => {
      updatePauseButton(next);
      showStatus(next ? "Extension paused. Refresh video page to see effect." : "Extension resumed. Refresh video page.", false);
    });
  });
});

openFolderBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "OPEN_SUBTITLE_FOLDER" }, () => {
    showStatus("Downloads page opened. Click \"Show in folder\" on a file to open its folder.", false);
  });
});

saveSubtitlesBtn.addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab || !tab.id || !tab.url || !tab.url.includes("study.com")) {
      showStatus("Please open this popup on a Study.com video page first.", true);
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: "GET_SUBTITLES_FOR_SAVE" }, (res) => {
      if (chrome.runtime.lastError) {
        showStatus("Could not get subtitles. Try refreshing the video page.", true);
        return;
      }
      if (res && res.error) {
        showStatus("No subtitles yet. Play the video to load captions first.", true);
        return;
      }
      if (!res || (!res.vttEn && !res.vttZh)) {
        showStatus("No subtitles to save.", true);
        return;
      }
      chrome.runtime.sendMessage({ type: "SAVE_SUBTITLES", payload: res }, () => {
        showStatus("Saved to Downloads. Look for files starting with StudyComSubtitles_.", false);
      });
    });
  });
});
