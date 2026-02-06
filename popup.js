const STORAGE_KEYS = {
  googleKey: "google_translate_api_key",
  translationSource: "translation_source",
  targetLanguage: "target_language",
  autoSaveSubtitles: "auto_save_subtitles",
  subtitleTrackMode: "subtitle_track_mode",
  extensionPaused: "extension_paused",
  ollamaModel: "ollama_model",
  ollamaBaseUrl: "ollama_base_url",
};
const input = document.getElementById("googleKey");
const translationSourceSelect = document.getElementById("translationSource");
const targetLanguageSelect = document.getElementById("targetLanguage");
const subtitleTrackModeSelect = document.getElementById("subtitleTrackMode");
const ollamaModelInput = document.getElementById("ollamaModel");
const ollamaBaseUrlInput = document.getElementById("ollamaBaseUrl");
const autoSaveSubtitlesCheckbox = document.getElementById("autoSaveSubtitles");
const pauseExtensionBtn = document.getElementById("pauseExtension");
const googleKeySection = document.getElementById("googleKeySection");
const ollamaSection = document.getElementById("ollamaSection");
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

function updateSourceVisibility() {
  const source = translationSourceSelect.value;
  googleKeySection.style.display = source === "google" ? "block" : "none";
  ollamaSection.style.display = source === "ollama" ? "block" : "none";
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
  STORAGE_KEYS.ollamaModel,
  STORAGE_KEYS.ollamaBaseUrl,
], (data) => {
  input.value = data[STORAGE_KEYS.googleKey] || "";
  translationSourceSelect.value = data[STORAGE_KEYS.translationSource] || "mymemory";
  targetLanguageSelect.value = data[STORAGE_KEYS.targetLanguage] || "zh-TW";
  subtitleTrackModeSelect.value = data[STORAGE_KEYS.subtitleTrackMode] || "dual";
  ollamaModelInput.value = data[STORAGE_KEYS.ollamaModel] || "translategemma:4b";
  ollamaBaseUrlInput.value = data[STORAGE_KEYS.ollamaBaseUrl] || "http://127.0.0.1:11435/v1";
  autoSaveSubtitlesCheckbox.checked = data[STORAGE_KEYS.autoSaveSubtitles] === true;
  updatePauseButton(!!data[STORAGE_KEYS.extensionPaused]);
  if (input.value) input.placeholder = "Key saved (edit and save to change)";
  updateSourceVisibility();
});

translationSourceSelect.addEventListener("change", updateSourceVisibility);

saveBtn.addEventListener("click", () => {
  const key = (input.value || "").trim();
  const source = translationSourceSelect.value;
  const target = targetLanguageSelect.value;
  const autoSave = autoSaveSubtitlesCheckbox.checked;
  const trackMode = subtitleTrackModeSelect.value;
  const ollamaModel = (ollamaModelInput.value || "").trim();
  const ollamaBaseUrl = (ollamaBaseUrlInput.value || "").trim();
  chrome.storage.local.set({
    [STORAGE_KEYS.googleKey]: key,
    [STORAGE_KEYS.translationSource]: source,
    [STORAGE_KEYS.targetLanguage]: target,
    [STORAGE_KEYS.autoSaveSubtitles]: autoSave,
    [STORAGE_KEYS.subtitleTrackMode]: trackMode,
    [STORAGE_KEYS.ollamaModel]: ollamaModel || "translategemma:4b",
    [STORAGE_KEYS.ollamaBaseUrl]: ollamaBaseUrl || "http://127.0.0.1:11435/v1",
  }, () => {
    const names = { mymemory: "MyMemory", libretranslate: "LibreTranslate", lingva: "Lingva", google: "Google", ollama: "Ollama" };
    showStatus("Saved. " + (names[source] || source) + " → " + target + ".", false);
  });
});

document.getElementById("testOllama")?.addEventListener("click", () => {
  const btn = document.getElementById("testOllama");
  const prevText = btn.textContent;
  btn.textContent = "Testing…";
  btn.disabled = true;
  chrome.runtime.sendMessage({ type: "TEST_OLLAMA" }, (res) => {
    btn.textContent = prevText;
    btn.disabled = false;
    if (chrome.runtime.lastError) {
      showStatus("Error: " + chrome.runtime.lastError.message, true);
      return;
    }
    if (res && res.ok && res.content) {
      showStatus("OK: " + res.content + (res.status ? " [HTTP " + res.status + "]" : ""), false);
    } else {
      const err = (res && res.error) ? res.error : "unknown";
      const preview = (res && res.rawPreview) ? res.rawPreview : "";
      const statusInfo = (res && res.status) ? " HTTP " + res.status + (res.statusText ? " " + res.statusText : "") : "";
      const keysInfo = (res && res.debugKeys && res.debugKeys.length) ? " Keys: " + res.debugKeys.join(",") : "";
      let msg = "Failed: " + err + statusInfo + keysInfo + (preview ? " (full response copied)" : "");
      if (err === "ollama_403_forbidden") {
        msg += ". 請用本機轉發：終端執行 python3 ollama-proxy.py 11435，URL 改成 http://127.0.0.1:11435/v1 並儲存。";
        if (res && res.requestUrl) msg += " 目前請求網址: " + res.requestUrl;
      }
      if (err === "ollama_connection_failed" || err === "Failed to fetch") msg += " 請確認：(1) Ollama 已啟動；(2) proxy 有在跑（python3 ollama-proxy.py 11435）；(3) URL 填 http://127.0.0.1:11435/v1";
      showStatus(msg, true);
      const toCopy = "Error: " + err + (res && res.status ? "\nHTTP: " + res.status + " " + (res.statusText || "") : "") + (res && res.debugKeys ? "\nTop-level keys: " + res.debugKeys.join(", ") : "") + "\n\nRaw response:\n" + (preview || "(none)");
      if (preview || res) navigator.clipboard.writeText(toCopy).catch(() => {});
    }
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
