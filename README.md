<p align="center">
  <img src="icons/icon-128.png" alt="Audker logo" width="96" />
</p>

# Audker — WhatsApp Audio Sticker & WhatsApp Sticker with Audio Maker

**Create a WhatsApp Audio Sticker (WhatsApp Sticker with Audio) locally in your browser.**

Audker is an unofficial Manifest V3 Chromium extension for **WhatsApp Web** (`https://web.whatsapp.com`) that lets you create and send a **WhatsApp sticker with audio** (from videos, images, or animated GIFs/WebPs/APNGs) — **100% locally in your browser** with zero external servers.

- **Version:** `0.3`
- **Author:** Kittyboy06
- **Repository:** https://github.com/kittyboy06/Audker

---

## Features

- **Three Creation Modes**
  - **Video:** Trim a video clip and keep its original audio in sync.
  - **Image + Audio:** Pair any still image (`JPG`, `PNG`, `WebP`, etc.) with an audio track or audio extracted from a video. Includes an experimental static-sticker toggle.
  - **Video or GIF + Audio:** Combine a muted video or animated `GIF`/`WebP`/`APNG` with a separate audio clip. Supports independent durations, looping, or freezing the final frame.
- **Interactive Editing Tools**
  - **Timeline Trimmer:** Frame-accurate start/end handles, playhead scrubbing, and audio waveform visualization.
  - **Video Cropper:** Interactive `Off`, `Free`, and `1:1` square crop overlay directly on the video preview.
  - **Framing Modes:** Choose between **Fit** (transparent edges) and **Crop** (fill square frame).
- **Smart Size Estimation Grid**
  - Analyzes the clip once and renders a **Resolution × FPS** matrix (`512 px` down to `64 px`, `30 fps` down to `5 fps`) showing estimated KB sizes under WhatsApp's **1 MB** sticker limit, automatically highlighting the recommended (`★`) option.
- **Native WhatsApp Web Integration**
  - Sets custom **Pack** and **Author** metadata (embedded in WhatsApp's `0x5741` EXIF tag).
  - Encrypts and uploads `.ogg` Opus audio and sends the `.webp` sticker directly to the open chat or your own chat, with optional native **Forward** modal integration.
  - Also supports downloading the generated `.webp` and `.ogg` files locally.
- **Privacy & Diagnostics**
  - Zero external network requests — all encoding uses WebCodecs (`AudioEncoder`, `ImageDecoder`), `OffscreenCanvas`, and `OfflineAudioContext`.
  - Built-in diagnostics and persistent log viewer (`logs.html`) that automatically masks phone numbers and long IDs (`…XXX`).

---

## Requirements

- A Chromium-based browser with **WebCodecs** (`AudioEncoder` with Opus support, `ImageDecoder`) and `OffscreenCanvas` (up-to-date **Google Chrome**, **Microsoft Edge**, or **Brave**).
- An active **WhatsApp Web** session at `https://web.whatsapp.com`.

---

## Installation (Load Unpacked)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/kittyboy06/Audker.git
   ```
2. Open `chrome://extensions` (or `edge://extensions`) in your browser.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `Audker` folder.
5. Open [WhatsApp Web](https://web.whatsapp.com/) and click the **Audker** toolbar icon to toggle the panel.

---

## Usage

1. Click the **Audker** extension icon in the browser toolbar (if WhatsApp Web isn't open, it opens or focuses it automatically).
2. Choose one of the three tabs: **Video**, **Image + audio**, or **Video or GIF + audio**.
3. Pick your media file(s), trim the clip (and optionally crop the video).
4. In **Format**, choose **Fit** or **Crop**, click **Calculate options**, and pick a resolution/FPS cell (or keep the `★` recommended selection).
5. In **Create & send**, optionally enter a **Pack** name and **Author**, click **Create sticker**, preview the synced result, and click **Send** (or **Download .webp & .ogg**).

---

## Architecture & File Structure

```text
Audker/
├── manifest.json            # MV3 extension manifest (permissions, content scripts, icons)
├── background.js            # Service worker: toolbar button handling, tab focus/reload
├── logs.html                # Options page: persistent log viewer UI
├── logs.js                  # Log viewer logic (filter, copy, JSON export, clear)
├── icons/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
└── src/
    ├── storage-bridge.js    # ISOLATED world bridge between page and chrome.storage.local
    ├── logger.js            # MAIN world structured logger with ID/phone masking
    ├── strings.js           # UI & error string dictionary (WAAS.t)
    ├── media-converter.js   # Local WebP + Ogg/Opus encoder, muxers, and size estimator
    ├── whatsapp-api.js      # WhatsApp Web internal module hooks, audio upload, send & forward
    ├── panel-ui.js          # Shadow DOM UI panel (Trusted Types safe, no innerHTML)
    └── bootstrap.js         # Startup polling for WhatsApp Web readiness & initial diagnostics
```

---

## Technical Details

- **WebP Container (`src/media-converter.js`):** Encodes individual frames via `OffscreenCanvas.convertToBlob({ type: "image/webp" })`, deduplicates consecutive identical frames using 32-bit aligned byte comparisons on 32×32 RGBA fingerprints, and assembles `VP8X` / `ANIM` / `ANMF` / `EXIF` chunks. WhatsApp sticker metadata (`sticker-pack-id`, `sticker-pack-name`, `sticker-pack-publisher`, `emojis`, `sound-sha256`) is stored in a big-endian TIFF `EXIF` block under tag `0x5741` (`"WA"`).
- **Ogg/Opus Container (`src/media-converter.js`):** Resamples audio to `48 kHz` mono via `OfflineAudioContext`, encodes Opus packets with `AudioEncoder` (`12–32 kbps` scaled to stay under `1 MB`), and wraps them in RFC 3533 Ogg pages with CRC-32 and RFC 7845 `OpusHead` / `OpusTags` headers.
- **WhatsApp Web Integration (`src/whatsapp-api.js`):** Uses WhatsApp Web's internal module loader (`window.require` / `importNamespace` / `requireLazy`) to enable sound sticker AB flags locally, encrypt and upload `.ogg` audio via `WAWebUploadManagerMainThread`, validate `isCompleteStickerAudio`, and dispatch sticker messages via `WAWebMediaPrep`.

---

## Troubleshooting

- Open **Test tools (log, diagnostics)** at the bottom of the Audker panel:
  - Click **Diagnostics** to inspect browser codec support (`OffscreenCanvas`, `WebP`, `AudioEncoder`, `Opus`) and loaded WhatsApp Web modules.
  - Click **View full log** (or open Extension Options) to inspect, filter errors, or export a `.json` log with masked phone numbers/IDs.

---

## Disclaimer

This is an **unofficial** extension and is not affiliated with, endorsed by, or connected to WhatsApp LLC or Meta Platforms, Inc. Because it relies on WhatsApp Web's internal modules, future WhatsApp Web updates may require adjustments to `src/whatsapp-api.js`.
