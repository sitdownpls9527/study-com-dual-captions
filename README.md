# Study.com Dual Captions (EN → zh-TW)

**Free & open source** · [MIT License](LICENSE) · [GitHub](https://github.com/sitdownpls9527/study-com-dual-captions)

Chrome extension that shows **English captions with Traditional Chinese translation** on Study.com videos. Choose from free machine-translation sources (MyMemory, LibreTranslate, Lingva) or your own Google API key. **Lingva** uses the same Google Translate engine without an API key (no quota for you). If one free source hits its limit, the extension automatically tries the others. **Quota is per user** (per device/IP for free APIs; per key for Google). Star, fork, and publish to Chrome Web Store welcome.

## Features

- Injects on `study.com` video pages
- Reads Wistia player captions and translates EN → zh-TW via your chosen source: **MyMemory** (free), **LibreTranslate** (free), **Lingva** (Google-style, free, no key), or **Google** (your API key)
- **Dual display**: English on top, zh-TW below in one overlay
- **Pre-translates** full caption track so no "Translating…" during playback; timing stays in sync
- **Auto-saves** subtitles to Downloads as `StudyComSubtitles_*_en.vtt` and `*_zh-TW.vtt` after translation
- **Target language** in popup: choose 繁體中文 (zh-TW), 简体中文 (zh-CN), Español, Français, Deutsch, 日本語, 한국어, and more. **Saved automatically**—no need to select again next time.
- **Translation source** in popup: pick MyMemory, LibreTranslate, Lingva, or Google (enter API key when Google is selected). All are **machine translation** (not generative AI). Free sources’ **quota is per user** (per IP/device). If one fails, others are tried automatically.

## Install (Chrome)

1. Open `chrome://extensions/`
2. Turn on **Developer mode**
3. Click **Load unpacked** and select this folder
4. The extension **Study.com Dual Captions (EN → zh-TW)** should appear

## Usage

1. Go to any Study.com video lesson page
2. Turn on **English** CC if needed (extension may enable it automatically)
3. Play the video; dual captions (EN + zh-TW) appear in the overlay

## Translation

- **All sources use machine translation** (statistical/neural MT), not generative AI. **Quota is per user**: free APIs limit by IP/device; Google uses your key’s quota.
- **Translation source** (popup): **MyMemory (free)**, **LibreTranslate (free)**, **Lingva (Google-style, free, no key)**, **Google (your API key)**, or **Ollama (local)**. If one free source hits its limit, the extension automatically tries the others. **Lingva** is a public front-end to Google Translate—same quality, no API key, effectively unlimited per user.
- **Google**: Only when "Google Translate" is selected, enter and save your API key (≈500K chars/month free). Stored locally; used only for translation requests.
- **Ollama**: Use a local Ollama server for full-subtitle translation. If you get 403, use the proxy below.

### Ollama（僅保留轉發方案）

**本機轉發（推薦）**  
專案內 **`ollama-proxy.py`**（免 Node）：終端執行 `python3 ollama-proxy.py 11435`，擴充功能 URL 設成 `http://127.0.0.1:11435/v1`。Proxy 會轉發到本機 11434 並去掉 Origin，即可避開 403。使用時該終端需保持開啟。

**Mac 快速啟動**：雙擊 **`start-ollama-proxy.command`** 即可啟動 proxy（無需手動輸入指令）。

## Subtitle files

- **Subtitle display** (popup): **Dual** (default) shows English + translation; **Single** shows only the translated line.
- **Auto-save** (popup): Off by default. Check **Auto-save subtitles to Downloads when ready** to save files automatically after translation; otherwise use **Save current video subtitles** manually.
- **Pause this extension** (popup): Temporarily disables the extension on Study.com. Click **Resume** to turn it back on; refresh the video page after resuming.
- Saved filenames: `StudyComSubtitles_LessonName_en.vtt` and `StudyComSubtitles_LessonName_{target}.vtt` (e.g. `_zh-TW.vtt`, `_es.vtt`).
- No subfolder is created (for better compatibility on Mac). You can create a **StudyComSubtitles** folder and move files there.
- Use **Open downloads page** in the popup to find files; click **Show in folder** on a file to open its folder.

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Chrome extension Manifest V3 |
| `content.js` | Injects on Study.com; finds Wistia video, captions, overlay |
| `content.css` | Overlay styles |
| `background.js` | Translation (MyMemory / Google), VTT fetch, download |
| `popup.html` / `popup.js` | Settings, API key, open downloads, save subtitles |

## Donate (USDT TRC20)

This project is free and open source. If it helps you, you can support development with USDT (TRC20):

| Network | Donation address |
|---------|-------------------|
| **USDT (TRC20)** | `TLZ2miFTzLpj98ZLWz6DUc1c79xAGocHSB` |

Donations are optional and do not affect functionality. The extension popup shows this address and a QR code for easy copying.

You can install from [GitHub](https://github.com/sitdownpls9527/study-com-dual-captions) (Load unpacked) or from the [Chrome Web Store](https://chrome.google.com/webstore) once the extension is published there.

**Publishing / 上架說明**  
The extension is fine to ship as-is. For Ollama, tell users to use the bundled proxy: run `python3 ollama-proxy.py 11435` and set the URL to `http://127.0.0.1:11435/v1`. Describe: “Ollama: run ollama-proxy.py and point the URL to 127.0.0.1:11435/v1 (see README).”

## Technical notes

- Captions are either fetched from Wistia VTT (`fast.wistia.net/embed/captions/{id}.vtt?language=eng`) or read from the page’s text track, then translated in batches and cached. Playback uses the same cue timing, so no sync issues.
- If VTT download fails, the extension falls back to reading from the video’s text track.
