(function () {
  "use strict";

  let overlay = null;
  let lastText = "";
  let translatePending = null;
  const preloadMap = {};
  const BATCH_SIZE = 5;
  const BATCH_DELAY_MS = 200;
  let vttCues = null;
  let timeupdateId = null;
  let videoHooked = false;
  let watchInterval = null;

  function getWistiaId() {
    const el =
      document.querySelector("[data-wistiaid]") ||
      document.querySelector("[data-video-loading-preview]");
    if (el) {
      return (
        el.getAttribute("data-wistiaid") ||
        el.getAttribute("data-video-loading-preview") ||
        ""
      ).trim();
    }
    const m = document.querySelector(".wistia_embed");
    if (m && m.id && m.id.startsWith("wistia_")) return m.id.replace("wistia_", "");
    return "";
  }

  function toVttTime(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.round((sec % 1) * 1000);
    return (
      String(h).padStart(2, "0") +
      ":" +
      String(m).padStart(2, "0") +
      ":" +
      String(s).padStart(2, "0") +
      "." +
      String(ms).padStart(3, "0")
    );
  }

  function buildVttFromCues(cues, useZh) {
    let out = "WEBVTT\n\n";
    for (let i = 0; i < cues.length; i++) {
      const c = cues[i];
      const text = useZh ? (c.zh || c.text) : c.text;
      if (!text) continue;
      out += toVttTime(c.startSec) + " --> " + toVttTime(c.endSec) + "\n";
      out += text + "\n\n";
    }
    return out;
  }

  function getSubtitlesForSave() {
    const title = (document.title || "Study.com").replace(/[\s|｜]/g, " ").trim();
    if (vttCues && vttCues.length > 0) {
      const hasAnyZh = vttCues.some((c) => {
        const z = (c.zh || "").trim();
        return z.length > 0 && !z.startsWith("[Translation failed:");
      });
      return {
        title,
        vttEn: buildVttFromCues(vttCues, false),
        vttZh: hasAnyZh ? buildVttFromCues(vttCues, true) : undefined,
      };
    }
    const video = getVideo();
    if (!video || !video.textTracks) return { error: "no_subtitles" };
    const track = Array.from(video.textTracks).find((t) => t.mode === "showing" || t.cues?.length > 0) || video.textTracks[0];
    if (!track || !track.cues || track.cues.length === 0) return { error: "no_subtitles" };
    const cues = [];
    for (let i = 0; i < track.cues.length; i++) {
      const c = track.cues[i];
      cues.push({
        startSec: c.startTime,
        endSec: c.endTime,
        text: (c.text || "").trim(),
        zh: preloadMap[c.text?.trim()] || "",
      });
    }
    const hasAnyZh = cues.some((c) => {
      const z = (c.zh || "").trim();
      return z.length > 0 && !z.startsWith("[Translation failed:");
    });
    return {
      title,
      vttEn: buildVttFromCues(cues, false),
      vttZh: hasAnyZh ? buildVttFromCues(cues, true) : undefined,
    };
  }

  function parseVtt(vttText) {
    const blocks = vttText.split(/\n\n+/);
    const cues = [];
    const timeRe = /^(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})/;
    function toSec(s) {
      const p = s.trim().split(/[:.]/).map(Number);
      return (p[0] || 0) * 3600 + (p[1] || 0) * 60 + (p[2] || 0) + (p[3] || 0) / 1000;
    }
    for (const block of blocks) {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) continue;
      let timeLine = "";
      let textLines = [];
      for (const line of lines) {
        if (timeRe.test(line)) {
          timeLine = line;
          const idx = lines.indexOf(line);
          textLines = lines.slice(idx + 1);
          break;
        }
      }
      if (!timeLine || !textLines.length) continue;
      const m = timeLine.match(timeRe);
      if (!m) continue;
      cues.push({
        startSec: toSec(m[1]),
        endSec: toSec(m[2]),
        text: textLines.join(" ").trim(),
      });
    }
    return cues;
  }

  function getVideoContainer() {
    return (
      document.querySelector(".wistia_video") ||
      document.querySelector("[class*='wistia_embed']") ||
      document.querySelector(".videoContainer")
    );
  }

  function getVideo() {
    const container = getVideoContainer();
    if (!container) return null;
    return (
      container.querySelector("video") ||
      document.querySelector('video[id^="wistia_simple_video"]')
    );
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    const container = getVideoContainer();
    if (!container) return null;
    overlay = document.createElement("div");
    overlay.id = "study-com-zh-overlay";
    overlay.className = "hidden";
    overlay.innerHTML =
      '<span class="study-com-en"></span><span class="study-com-zh"></span>';
    container.style.position = container.style.position || "relative";
    container.appendChild(overlay);
    return overlay;
  }

  let subtitleTrackMode = "dual";

  function showDual(englishText, chineseText, isLoading) {
    const el = ensureOverlay();
    if (!el) return;
    const en = el.querySelector(".study-com-en");
    const zh = el.querySelector(".study-com-zh");
    if (!en || !zh) return;
    el.classList.remove("hidden", "loading");
    if (subtitleTrackMode === "single") {
      en.textContent = "";
      en.style.display = "none";
      zh.textContent = chineseText || "";
    } else {
      en.style.display = "";
      en.textContent = englishText || "";
      zh.textContent = chineseText || "";
    }
    if (isLoading) el.classList.add("loading");
    if (!englishText && !chineseText) el.classList.add("hidden");
  }

  function setLoading(englishText) {
    const el = ensureOverlay();
    if (!el) return;
    const en = el.querySelector(".study-com-en");
    const zh = el.querySelector(".study-com-zh");
    if (subtitleTrackMode === "single") {
      if (en) en.style.display = "none";
      if (zh) zh.textContent = "Translating…";
    } else {
      if (en) en.textContent = englishText || "";
      if (zh) zh.textContent = "Translating…";
    }
    el.classList.remove("hidden");
    el.classList.add("loading");
  }

  function getTextFromActiveCues(track) {
    if (!track || !track.activeCues) return "";
    const list = track.activeCues;
    const parts = [];
    for (let i = 0; i < list.length; i++) {
      const cue = list[i];
      if (cue && cue.text) parts.push(cue.text.trim());
    }
    return parts.join("\n").trim();
  }

  function translateOne(englishText) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: "TRANSLATE", text: englishText },
        (res) => {
          const translated = res && res.ok ? res.translated : "";
          preloadMap[englishText] = translated;
          resolve(translated);
        }
      );
    });
  }

  function translateAndShow(englishText) {
    if (!englishText || englishText === lastText) return;
    if (preloadMap[englishText] !== undefined) {
      showDual(englishText, preloadMap[englishText] || "", false);
      lastText = englishText;
      return;
    }
    lastText = englishText;
    if (translatePending) {
      translatePending = englishText;
      return;
    }
    translatePending = englishText;
    setLoading(englishText);
    chrome.runtime.sendMessage(
      { type: "TRANSLATE", text: englishText },
      (res) => {
        const next = translatePending;
        translatePending = null;
        preloadMap[englishText] = res && res.ok ? res.translated : "";
        if (next !== englishText && next) {
          translateAndShow(next);
          return;
        }
        if (res && res.ok && res.translated) {
          showDual(englishText, res.translated, false);
        } else {
          showDual(englishText, preloadMap[englishText] || "", true);
        }
      }
    );
  }

  /** Preload all cues: batch-translate and fill preloadMap so playback shows no "Translating…" */
  function preloadAllCues(track) {
    if (!track || !track.cues || track.cues.length === 0) return;
    const unique = new Set();
    for (let i = 0; i < track.cues.length; i++) {
      const t = (track.cues[i].text || "").trim();
      if (t && !preloadMap[t]) unique.add(t);
    }
    const list = Array.from(unique);
    if (list.length === 0) return;
    let index = 0;
    function runBatch() {
      const chunk = list.slice(index, index + BATCH_SIZE);
      index += BATCH_SIZE;
      Promise.all(chunk.map((text) => translateOne(text)))
        .then(() => {
          if (index < list.length)
            setTimeout(runBatch, BATCH_DELAY_MS);
        })
        .catch(() => {
          if (index < list.length) setTimeout(runBatch, BATCH_DELAY_MS);
        });
    }
    runBatch();
  }

  function clearCaption() {
    lastText = "";
    showDual("", "", false);
  }

  function attachToTrack(track) {
    if (!track || track._studyComHooked) return;
    track._studyComHooked = true;
    track.addEventListener("cuechange", () => {
      const text = getTextFromActiveCues(track);
      if (text) translateAndShow(text);
      else clearCaption();
    });
    function tryPreload() {
      if (track.cues && track.cues.length > 0) {
        preloadAllCues(track);
        return;
      }
      setTimeout(tryPreload, 500);
    }
    setTimeout(tryPreload, 300);
  }

  function tryHookTextTracks(video) {
    if (!video || !video.textTracks || video.textTracks.length === 0)
      return false;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      if (track.mode === "showing") {
        attachToTrack(track);
        return true;
      }
    }
    const en = Array.from(tracks).find(
      (t) =>
        (t.language || "").toLowerCase().startsWith("en") ||
        (t.label || "").toLowerCase().includes("english")
    );
    if (en) {
      en.mode = "showing";
      attachToTrack(en);
      return true;
    }
    if (tracks[0]) {
      tracks[0].mode = "showing";
      attachToTrack(tracks[0]);
      return true;
    }
    return false;
  }

  function findCueAtTime(cues, t) {
    if (!cues || !cues.length) return null;
    for (let i = 0; i < cues.length; i++) {
      const c = cues[i];
      if (t >= c.startSec && t <= c.endSec) return c;
    }
    return null;
  }

  function startVttOverlay(video, cues) {
    if (timeupdateId) return;
    let translatingShown = false;
    function onTime() {
      const t = video.currentTime;
      const c = findCueAtTime(cues, t);
      if (c) {
        const zh = c.zh || "";
        // If translation is not ready and video is playing, show "Translating…"
        if (!zh && video.currentTime > 0 && !video.paused) {
          if (!translatingShown) {
            setLoading(c.text);
            translatingShown = true;
          }
        } else {
          translatingShown = false;
          showDual(c.text, zh, false);
        }
      } else {
        translatingShown = false;
        clearCaption();
      }
    }
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("play", onTime);
    timeupdateId = () => {
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("play", onTime);
    };
    onTime();
  }

  function translateVttCues(cues, done) {
    let index = 0;
    function run() {
      const chunk = cues.slice(index, index + BATCH_SIZE);
      index += BATCH_SIZE;
      if (chunk.length === 0) {
        done();
        return;
      }
      Promise.all(
        chunk.map((c) =>
          translateOne(c.text).then((zh) => {
            c.zh = zh;
          })
        )
      ).then(() => {
        setTimeout(run, BATCH_DELAY_MS);
      });
    }
    run();
  }

  /** Ollama: send full subtitle at once, get full translation, then mount. Some wait time. */
  function translateVttCuesOllama(cues, done) {
    const texts = cues.map((c) => c.text || "");
    // Show "Translating…" immediately when translation starts
    const video = getVideo();
    if (video && video.currentTime > 0) {
      setLoading("");
    }
    chrome.runtime.sendMessage({ type: "TRANSLATE_OLLAMA_FULL", texts }, (res) => {
      if (res && res.ok && Array.isArray(res.translated) && res.translated.length > 0) {
        res.translated.forEach((zh, i) => {
          if (cues[i]) cues[i].zh = zh || "";
        });
      } else if (res && !res.ok && cues.length > 0) {
        cues[0].zh = "[Translation failed: " + (res.error || "check Ollama connection") + "]";
      }
      done();
    });
  }

  function tryVttThenTrack(video) {
    const wistiaId = getWistiaId();
    if (!wistiaId) {
      tryHookTextTracks(video);
      return;
    }
    chrome.runtime.sendMessage({ type: "FETCH_VTT", wistiaId }, (res) => {
      if (res && res.ok && res.vttText) {
        const rawCues = parseVtt(res.vttText);
        if (rawCues.length === 0) {
          tryHookTextTracks(video);
          return;
        }
        vttCues = rawCues;
        chrome.storage.local.get("translation_source", (data) => {
          const source = (data.translation_source || "mymemory").toLowerCase();
          const onDone = () => {
            startVttOverlay(video, vttCues);
            autoSaveSubtitles();
          };
          if (source === "ollama") {
            translateVttCuesOllama(vttCues, onDone);
          } else {
            translateVttCues(vttCues, onDone);
          }
        });
      } else {
        tryHookTextTracks(video);
      }
    });
  }

  function watchForVideo() {
    const video = getVideo();
    if (!video || videoHooked) return;
    videoHooked = true;
    clearInterval(watchInterval);
    tryVttThenTrack(video);
  }

  function autoSaveSubtitles() {
    chrome.storage.local.get("auto_save_subtitles", (stored) => {
      if (stored.auto_save_subtitles === false) return;
      const data = getSubtitlesForSave();
      if (data.error || !data.vttEn) return;
      chrome.runtime.sendMessage(
        { type: "SAVE_SUBTITLES", payload: data, openPage: false },
        () => {}
      );
    });
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "GET_SUBTITLES_FOR_SAVE") {
      sendResponse(getSubtitlesForSave());
    }
  });

  function startWatching() {
    if (watchInterval) return;
    watchInterval = setInterval(watchForVideo, 800);
    setTimeout(() => {
      if (watchInterval) {
        clearInterval(watchInterval);
        watchInterval = null;
      }
    }, 30000);
    watchForVideo();
  }

  function stopWatching() {
    if (watchInterval) {
      clearInterval(watchInterval);
      watchInterval = null;
    }
    if (timeupdateId) {
      timeupdateId();
      timeupdateId = null;
    }
    const container = getVideoContainer();
    if (container) {
      const el = container.querySelector("#study-com-zh-overlay");
      if (el) el.remove();
    }
    overlay = null;
    videoHooked = false;
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.subtitle_track_mode) {
      subtitleTrackMode = changes.subtitle_track_mode.newValue || "dual";
    }
    if (changes.extension_paused) {
      if (changes.extension_paused.newValue) stopWatching();
      else startWatching();
    }
  });

  chrome.storage.local.get(["extension_paused", "subtitle_track_mode"], (data) => {
    subtitleTrackMode = data.subtitle_track_mode || "dual";
    if (data.extension_paused) return;
    startWatching();
  });
})();
