/**
 * Translation: MyMemory, LibreTranslate, Lingva (Google-style, no key), or Google (API key).
 * Free options use machine translation; quota is per user (per IP / per instance). Fallback chain when one fails.
 */

const GOOGLE_KEY_STORAGE = "google_translate_api_key";
const TRANSLATION_SOURCE_STORAGE = "translation_source";
const TARGET_LANGUAGE_STORAGE = "target_language";
const OLLAMA_MODEL_STORAGE = "ollama_model";
const OLLAMA_BASE_URL_STORAGE = "ollama_base_url";
const OLLAMA_DEFAULT_BASE = "http://127.0.0.1:11435/v1";
function getOllamaChatUrl(base) {
  const b = (base || OLLAMA_DEFAULT_BASE).trim().replace(/\/+$/, "");
  const path = /\/v1(\/|$)/i.test(b) ? "/chat/completions" : "/api/chat";
  return b ? b + path : OLLAMA_DEFAULT_BASE + "/chat/completions";
}
function extractChatContent(data) {
  if (!data || typeof data !== "object") return "";
  const c = data.message?.content ?? data.content ?? data.text ?? data.output ?? data.response;
  if (typeof c === "string" && c.trim()) return c.trim();
  const choice = data.choices?.[0] ?? data.data?.[0];
  const msg = choice?.message ?? choice;
  if (msg && typeof msg.content === "string" && msg.content.trim()) return msg.content.trim();
  if (choice?.delta?.content) return String(choice.delta.content).trim();
  const first = data.choices?.[0];
  if (first?.text) return String(first.text).trim();
  return "";
}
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
  if (msg.type === "TEST_OLLAMA") {
    (async () => {
      const { [OLLAMA_MODEL_STORAGE]: model, [OLLAMA_BASE_URL_STORAGE]: baseUrl } = await chrome.storage.local.get([OLLAMA_MODEL_STORAGE, OLLAMA_BASE_URL_STORAGE]);
      const modelName = (model || "translategemma:4b").trim() || "translategemma:4b";
      const url = getOllamaChatUrl(baseUrl);
      const testPrompt = "Translate to Traditional Chinese. Reply with only the translation, nothing else: Hello";
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "StudyComDualCaptions/1.0",
          },
          body: JSON.stringify({ model: modelName, messages: [{ role: "user", content: testPrompt }], stream: false }),
        });
        const raw = await res.text();
        const status = res.status;
        const statusText = res.statusText;
        if (status === 403) return { ok: false, error: "ollama_403_forbidden", status, statusText, rawPreview: raw.slice(0, 500), requestUrl: url };
        let data;
        try {
          data = raw ? JSON.parse(raw) : {};
        } catch (_) {
          return { ok: false, error: "ollama_invalid_response", rawPreview: raw.slice(0, 500), status, statusText };
        }
        if (data.error) return { ok: false, error: String(data.error), rawPreview: raw.slice(0, 500), status, statusText };
        const content = extractChatContent(data);
        if (!content) {
          return { ok: false, error: "ollama_no_content", rawPreview: raw.slice(0, 1500), status, statusText, debugKeys: data ? Object.keys(data) : [] };
        }
        return { ok: true, content, status, statusText };
      } catch (e) {
        return { ok: false, error: (e.message || "ollama_connection_failed").replace(/^Failed to execute.*$/i, "ollama_connection_failed") };
      }
    })().then(sendResponse);
    return true;
  }
  if (msg.type === "TRANSLATE_OLLAMA_FULL") {
    const texts = msg.texts || [];
    if (texts.length === 0) {
      sendResponse({ ok: true, translated: [] });
      return true;
    }
    (async () => {
      const { [TARGET_LANGUAGE_STORAGE]: target, [OLLAMA_MODEL_STORAGE]: model, [OLLAMA_BASE_URL_STORAGE]: baseUrl } = await chrome.storage.local.get([TARGET_LANGUAGE_STORAGE, OLLAMA_MODEL_STORAGE, OLLAMA_BASE_URL_STORAGE]);
      const targetLang = (msg.targetLang || target || "zh-TW").trim();
      const modelName = (msg.model || model || "translategemma:4b").trim() || "translategemma:4b";
      const langNames = { "zh-TW": "Traditional Chinese", "zh-CN": "Simplified Chinese", "es": "Spanish", "fr": "French", "de": "German", "ja": "Japanese", "ko": "Korean", "pt": "Portuguese", "vi": "Vietnamese", "th": "Thai", "id": "Indonesian", "ru": "Russian", "ar": "Arabic" };
      const langLabel = langNames[targetLang] || targetLang;
      const prompt = `Translate the following subtitle lines to ${langLabel}. Output exactly ${texts.length} lines. One translation per line, in the same order. No numbering and no other text.\n\n${texts.join("\n")}`;
      const url = getOllamaChatUrl(msg.baseUrl || baseUrl);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "StudyComDualCaptions/1.0",
          },
          body: JSON.stringify({ model: modelName, messages: [{ role: "user", content: prompt }], stream: false }),
        });
        const raw = await res.text();
        if (res.status === 403) return { ok: false, error: "ollama_403_forbidden" };
        let data;
        try {
          data = raw ? JSON.parse(raw) : {};
        } catch (_) {
          return { ok: false, error: "ollama_invalid_response" };
        }
        if (data.error) return { ok: false, error: String(data.error) };
        const content = extractChatContent(data);
        if (!content) return { ok: false, error: res.ok ? "ollama_empty" : (data.error || "ollama_no_content") };
        const lines = content.split(/\n/).map((s) => s.replace(/^\d+\.\s*/, "").trim()).filter(Boolean);
        const translated = texts.map((_, i) => lines[i] || "");
        return { ok: true, translated };
      } catch (e) {
        return { ok: false, error: (e.message || "ollama_connection_failed").replace(/^Failed to execute.*$/i, "ollama_connection_failed") };
      }
    })().then(sendResponse);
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
    const tryOllama = async () => {
      const { [OLLAMA_MODEL_STORAGE]: model, [OLLAMA_BASE_URL_STORAGE]: baseUrl } = await chrome.storage.local.get([OLLAMA_MODEL_STORAGE, OLLAMA_BASE_URL_STORAGE]);
      const modelName = (model || "translategemma:4b").trim() || "translategemma:4b";
      const langNames = { "zh-TW": "Traditional Chinese", "zh-CN": "Simplified Chinese", "es": "Spanish", "fr": "French", "de": "German", "ja": "Japanese", "ko": "Korean", "pt": "Portuguese", "vi": "Vietnamese", "th": "Thai", "id": "Indonesian", "ru": "Russian", "ar": "Arabic" };
      const langLabel = langNames[targetLang] || targetLang;
      const prompt = `Translate the following to ${langLabel}. Reply with only the translation, nothing else.\n\n${text}`;
      const url = getOllamaChatUrl(baseUrl);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "StudyComDualCaptions/1.0",
          },
          body: JSON.stringify({ model: modelName, messages: [{ role: "user", content: prompt }], stream: false }),
        });
        const data = await res.json();
        const t = (data.message && data.message.content) ? String(data.message.content).trim() : "";
        return t || null;
      } catch (_) { return null; }
    };
    let translated = null;
    if (preferred === "ollama") {
      translated = await tryOllama();
      if (!translated) translated = await tryMyMemory();
      if (!translated) translated = await tryLingva();
      if (!translated) translated = await tryLibreTranslate();
    } else if (preferred === "google") {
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
