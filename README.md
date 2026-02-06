# Study.com Dual Captions (EN → zh-TW)

**Free & open source** · [MIT License](LICENSE)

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
- **Translation source** (popup): **MyMemory (free)**, **LibreTranslate (free)**, **Lingva (Google-style, free, no key)**, or **Google (your API key)**. If one free source hits its limit, the extension automatically tries the others. **Lingva** is a public front-end to Google Translate—same quality, no API key, effectively unlimited per user.
- **Google**: Only when "Google Translate" is selected, enter and save your API key (≈500K chars/month free). Stored locally; used only for translation requests.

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

| Network | Address (replace with your wallet) |
|---------|-------------------------------------|
| **USDT (TRC20)** | `TLZ2miFTzLpj98ZLWz6DUc1c79xAGocHSB` |

Donations are optional and do not affect functionality.

**Before publishing**: In `popup.js`, set `DONATE_URL` to your GitHub repo or donation page if you want the popup donate link to point to your page.

## Publishing to Chrome Web Store

### Will it pass review?

In general, **yes**, if you follow the checklist below. This extension has a **single purpose** (captions/translation on Study.com), uses **only necessary permissions**, and **does not collect personal data**—caption text is sent only to translation APIs to provide the feature. Chrome may still ask for a **privacy policy URL**; use your repo’s **PRIVACY.md** (e.g. `https://github.com/YOUR_USERNAME/study-com-dual-captions/blob/main/PRIVACY.md`).

**Pre-submission checklist:**  
- [ ] Add a **privacy policy** link in the store listing (point to PRIVACY.md).  
- [ ] In the dashboard, **justify each permission** (storage = settings; downloads = saving subtitles; tabs = “Save current video subtitles”; host = study.com + translation/caption APIs).  
- [ ] **Description and screenshots** match the extension (no misleading claims).  
- [ ] **Icons** 128×128 and 48×48.  
- [ ] No off-store code; your code is self-contained.

### Upload steps

1. **Developer account**: [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time fee ~$5 USD).
2. **Package**: Zip the project (include `manifest.json`, `background.js`, `content.js`, `content.css`, `popup.html`, `popup.js`; exclude `.git` / `node_modules`).
3. **Icons**: Provide 128×128 and 48×48.
4. **Listing**: Short description, screenshots, and **privacy policy URL** (e.g. link to PRIVACY.md on GitHub).
5. **Upload**: Upload zip, set visibility to Public, submit for review.

You can keep both GitHub and Chrome Web Store; users can install from either.

## Technical notes

- Captions are either fetched from Wistia VTT (`fast.wistia.net/embed/captions/{id}.vtt?language=eng`) or read from the page’s text track, then translated in batches and cached. Playback uses the same cue timing, so no sync issues.
- If VTT download fails, the extension falls back to reading from the video’s text track.
