/**
 * Translation: MyMemory, LibreTranslate, Lingva (Google-style, no key), or Google (API key).
 * Free options use machine translation; quota is per user (per IP / per instance). Fallback chain when one fails.
 */

const GOOGLE_KEY_STORAGE = "google_translate_api_key";
const TRANSLATION_SOURCE_STORAGE = "translation_source";
const TARGET_LANGUAGE_STORAGE = "target_language";
const MYMEMORY_URL = "https://api.mymemory.translated.net/get";
const GOOGLE_TRANSLATE_URL = "https://translation.googleapis.com/language/translate/v2";
const LIBRETRANSLATE_URLS = [
  "https://libretranslate.argosopentech.com/translate",
  "https://libretranslate.com/translate",
];
// Lingva: public instances, same quality as Google Translate, no API key (GET /api/v1/source/target/query)
const LINGVA_BASES = [
  "https://lingva.ml",
  "https://translate.igna.wtf",
  "https://translate.plausibility.cloud",
  "https://lingva.lunar.icu",
];
const CACHE_KEY = "translation_cache";
const CACHE_MAX = 500;
const SUBTITLE_FOLDER = "StudyComSubtitles";

function sanitizeFileName(name) {
  return name.replace(/[<>:"/\\|?*]/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "subtitles";
}

function openDownloadsPage() {
  chrome.tabs.create({ url: "chrome://downloads" });
}

function makeDataUrl(mime, text) {
  return "data:" + mime + ";charset=utf-8," + encodeURIComponent(text);
}

function openSubtitleFolder() {
  const readme = "Study.com dual subtitles (EN + zh-TW).\nSave and load subtitles from this same folder.\nUse the extension \"Save current subtitles\" to save here.";
  const url = makeDataUrl("text/plain", readme);
  chrome.downloads.download(
    { url, filename: `${SUBTITLE_FOLDER}_README.txt`, saveAs: false },
    () => { openDownloadsPage(); }
  );
}

function saveSubtitlesToFolder(payload, callback, targetLang) {
  const { title, vttEn, vttZh, openPage } = payload;
  if (!title || (!vttEn && !vttZh)) {
    if (callback) callback();
    return;
  }
  const base = sanitizeFileName(title);
  const lang = (targetLang || "zh-TW").replace(/[^a-z\-]/gi, "");
  const downloads = [];
  if (vttEn) downloads.push({ url: makeDataUrl("text/vtt", vttEn), filename: `${SUBTITLE_FOLDER}_${base}_en.vtt` });
  if (vttZh) downloads.push({ url: makeDataUrl("text/vtt", vttZh), filename: `${SUBTITLE_FOLDER}_${base}_${lang || "zh-TW"}.vtt` });
  let done = 0;
  function onDone() {
    done++;
    if (done === downloads.length) {
      if (openPage) setTimeout(openDownloadsPage, 500);
      if (callback) callback();
    }
  }
  downloads.forEach((opts) => {
    chrome.downloads.download({ url: opts.url, filename: opts.filename, saveAs: false }, onDone);
  });
}

async function getCachedTranslation(text, target) {
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = stored[CACHE_KEY] || {};
  const key = (target || "zh-TW") + ":" + text.trim().toLowerCase();
  if (cache[key]) return cache[key];
  return null;
}

async function setCachedTranslation(text, result, target) {
  const stored = await chrome.storage.local.get(CACHE_KEY);
  const cache = stored[CACHE_KEY] || {};
  const key = (target || "zh-TW") + ":" + text.trim().toLowerCase();
  cache[key] = result;
  const keys = Object.keys(cache);
  if (keys.length > CACHE_MAX) {
    for (let i = 0; i < keys.length - CACHE_MAX; i++) delete cache[keys[i]];
  }
  await chrome.storage.local.set({ [CACHE_KEY]: cache });
}

function tryFetchVtt(wistiaId) {
  const urls = [
    `https://fast.wistia.net/embed/captions/${wistiaId}.vtt?language=eng`,
    `https://fast.wistia.com/embed/captions/${wistiaId}.vtt?language=eng`,
    `https://fast.wistia.com/embed/medias/${wistiaId}/${wistiaId}.vtt?language=eng`,
  ];
  return (async () => {
    for (const url of urls) {
      try {
        const res = await fetch(url, { method: "GET" });
        if (res.ok) {
          const text = await res.text();
          if (text.includes("WEBVTT") && text.includes("-->")) {
            return { ok: true, vttText: text };
          }
        }
      } catch (_) {}
    }
    return { ok: false, error: "vtt_not_found" };
  })();
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "OPEN_SUBTITLE_FOLDER") {
    openSubtitleFolder();
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === "OPEN_DOWNLOADS_PAGE") {
    openDownloadsPage();
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === "SAVE_SUBTITLES") {
    const payload = Object.assign({}, msg.payload || {});
    payload.openPage = msg.openPage !== false;
    chrome.storage.local.get(TARGET_LANGUAGE_STORAGE, (data) => {
      saveSubtitlesToFolder(payload, () => sendResponse({ ok: true }), data[TARGET_LANGUAGE_STORAGE]);
    });
    return true;
  }
  if (msg.type === "FETCH_VTT") {
    const id = (msg.wistiaId || "").trim();
    if (!id) {
      sendResponse({ ok: false, error: "no_id" });
      return true;
    }
    tryFetchVtt(id).then(sendResponse);
    return true;
  }
  if (msg.type !== "TRANSLATE") return;
  const text = (msg.text || "").trim();
  if (!text) {
    sendResponse({ ok: false, error: "empty" });
    return true;
  }
  (async () => {
    const { [GOOGLE_KEY_STORAGE]: apiKey, [TRANSLATION_SOURCE_STORAGE]: source, [TARGET_LANGUAGE_STORAGE]: target } = await chrome.storage.local.get([GOOGLE_KEY_STORAGE, TRANSLATION_SOURCE_STORAGE, TARGET_LANGUAGE_STORAGE]);
    const preferred = (source || "mymemory").toLowerCase();
    const targetLang = (target || "zh-TW").trim();
    const cached = await getCachedTranslation(text, targetLang);
    if (cached) return { ok: true, translated: cached };
    const libretranslateTarget = (targetLang === "zh-TW" || targetLang === "zh-CN") ? "zh" : targetLang;
    const tryGoogle = async () => {
      if (!apiKey || !apiKey.trim()) return null;
      try {
        const params = new URLSearchParams({ key: apiKey.trim(), q: text, target: targetLang });
        const res = await fetch(`${GOOGLE_TRANSLATE_URL}?${params}`, { method: "POST" });
        const data = await res.json();
        if (data.error) return null;
        const t = (data.data && data.data.translations && data.data.translations[0] && data.data.translations[0].translatedText) || "";
        return (t && t.trim()) ? t : null;
      } catch (_) { return null; }
    };
    const tryMyMemory = async () => {
      try {
        const params = new URLSearchParams({ q: text, langpair: "en|" + targetLang });
        const res = await fetch(`${MYMEMORY_URL}?${params}`);
        const data = await res.json();
        if (data.responseStatus !== 200 || !data.responseData) return null;
        const t = (data.responseData.translatedText || "").trim();
        return t || null;
      } catch (_) { return null; }
    };
    const tryLibreTranslate = async () => {
      const body = JSON.stringify({ q: text, source: "en", target: libretranslateTarget, format: "text" });
      for (const baseUrl of LIBRETRANSLATE_URLS) {
        try {
          const res = await fetch(baseUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
          });
          const data = await res.json();
          if (res.ok && data.translatedText != null) {
            const t = String(data.translatedText).trim();
            if (t) return t;
          }
        } catch (_) {}
      }
      return null;
    };
    const tryLingva = async () => {
      const path = "/api/v1/en/" + targetLang + "/" + encodeURIComponent(text);
      for (const base of LINGVA_BASES) {
        try {
          const res = await fetch(base + path, { method: "GET" });
          const data = await res.json();
          if (res.ok && data.translation != null) {
            const t = String(data.translation).trim();
            if (t) return t;
          }
        } catch (_) {}
      }
      return null;
    };
    let translated = null;
    if (preferred === "google") {
      translated = await tryGoogle();
      if (!translated) translated = await tryLingva();
      if (!translated) translated = await tryMyMemory();
      if (!translated) translated = await tryLibreTranslate();
    } else if (preferred === "lingva") {
      translated = await tryLingva();
      if (!translated) translated = await tryMyMemory();
      if (!translated) translated = await tryLibreTranslate();
    } else if (preferred === "libretranslate") {
      translated = await tryLibreTranslate();
      if (!translated) translated = await tryLingva();
      if (!translated) translated = await tryMyMemory();
    } else {
      translated = await tryMyMemory();
      if (!translated) translated = await tryLingva();
      if (!translated) translated = await tryLibreTranslate();
    }
    if (translated) {
      await setCachedTranslation(text, translated, targetLang);
      return { ok: true, translated };
    }
    return { ok: false, error: "translation_failed" };
  })().then(sendResponse);
  return true;
});
