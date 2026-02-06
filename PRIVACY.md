# Privacy Policy — Study.com Dual Captions

**Last updated:** 2025

This policy describes how the **Study.com Dual Captions** Chrome extension handles information.

## What this extension does

- Runs only on **study.com** video pages.
- Reads on-page video captions, translates them via external translation services, and shows the result on the same page.
- Optionally saves subtitle files to your **Downloads** folder and stores your settings (e.g. target language, API key) **locally in your browser**.

## Data we do NOT collect

- We do **not** collect your name, email, or any account data.
- We do **not** collect analytics, usage statistics, or browsing history.
- We do **not** sell or share your data with advertisers or data brokers.

## Data that leaves your device

- **Caption text** from the video is sent to translation APIs **only when you use the extension** on a Study.com video page. The extension may use:
  - MyMemory (mymemory.translated.net)
  - LibreTranslate (libretranslate.com, libretranslate.argosopentech.com)
  - Lingva (lingva.ml and other public instances)
  - Google Cloud Translation (only if you enter your own API key in the extension)
  - **Ollama (local)**: If you choose “Ollama (local, full subtitle)”, caption text is sent only to your local Ollama instance via the local proxy (e.g. http://127.0.0.1:11435 → http://127.0.0.1:11434). No caption data is sent to the internet.
- This is necessary to show translated subtitles. We do not control these third-party services; their own privacy policies apply to the data they receive.

## Data stored on your device

- **Settings** (translation source, target language, optional Google API key, auto-save preference, subtitle display mode, pause state) are stored in Chrome’s local storage and are **not** sent to the developer.
- **Translation cache** is kept locally to reduce repeated API calls; it is not sent to us.

## Permissions and why we use them

| Permission        | Use |
|-------------------|-----|
| **storage**       | Save your settings and translation cache locally. |
| **downloads**     | Save subtitle files to your Downloads folder when you choose to save. |
| **tabs**          | Detect the active tab so “Save current video subtitles” works on the correct page. |
| **Host permissions** | study.com (injection), translation and caption APIs (to fetch captions and translations), QR server (donation QR in popup). |

We do not use these for tracking, advertising, or anything beyond the features described in the extension listing.

## Open source

The extension code is open source so you can verify this behavior. No hidden or off-store code is used for core functionality.

## Contact

If you have questions about this policy, open an issue in the extension’s GitHub repository.
