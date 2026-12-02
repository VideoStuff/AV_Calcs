# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"AV Show Calculators": a static, installable web app (PWA) of field calculators for live AV shows (storage, 3-phase power, projector, pixel density, LED wall, camera lens, resolution scaling + EDID export, cabling reference). There is no build step, bundler, package.json, linter or test suite. The whole app is `index.html` (HTML, CSS and one IIFE of vanilla JS), plus `sw.js`, `manifest.webmanifest` and icon files. Fonts: on bohtools.com (and its preview) the shared BOHtools fonts (`/shared/fonts/fonts.css`, built by the BOHtools repo's `tools/fonts.mjs`; a font or weight this app starts using must be added there too), anywhere else Google Fonts; the small script at the top of `<head>` chooses, and falls back to Google if the shared fonts don't load. Keep its Google Fonts address in step with the families used.

`Tanker Run.html` is an unrelated standalone game that lives in the same repo; leave it alone unless asked.

## Running and testing

- Open `index.html` directly, or serve the folder (`python3 -m http.server`). The service worker only registers over http(s), not `file://`.
- There are no tests. Verify changes in a real browser with Playwright (preinstalled in this environment: `require('playwright')`, plain `chromium.launch()`): load `index.html#<tab>`, drive inputs, read `#id` text, collect `pageerror`, and screenshot desktop and an iPhone-sized viewport. Jump to a tab with a hash: `#storage #power #projector #pixels #led #camera #scaling #cables`.
- EDID files from the Res Scaling tab can be checked with `edid-decode -c file.bin` (`apt-get install edid-decode`). Every export should report `EDID conformity: PASS`; the only acceptable leftover warning is the made-up "AVS" manufacturer ID.

## Releasing (every change gets published)

Every BOHtools repository uses the same two branch names:
- **`test`**: work in progress, shown on the BOHtools test site. Commit and push changes here, after asking the owner.
- **`live`**: what bohtools.com/avcalcs/ shows. Push to `live` only when the owner says so for that push, and only commits
  that are already on `test`. Mark each release that goes to `live` with a git tag (`vX.Y`).
- Pushing here doesn't change either site by itself: the site is rebuilt from the BOHtools repository (a push to its
  `test` / `live` branch, or its publish Action run by hand). Offer to start that rebuild after pushing.
- GitHub Pages (`https://videostuff.github.io/AV_Calcs/`) still deploys from `claude/great-mendel-augco9` until the owner
  switches it to `live` (Settings → Pages). Until then, when pushing to `live`, also push the same commit there:
  `git push origin HEAD:claude/great-mendel-augco9`. Once it is switched, that branch is no longer used.
- `bohtools-style` and `ccr-f8eb4809-68vjb4` (the old default branch) are kept for now but no longer used. The old default
  branch differs only in its own copy of `Tanker Run.html`.

Every published change bumps the version in three places, kept in step:
1. `<span id="app-ver" class="appver">vX.Y</span>` in the top bar of `index.html`
2. `const APP_VERSION='X.Y'` in `index.html` (written into downloaded show files)
3. `const CACHE = 'avcalcs-X.Y'` in `sw.js`

Icon URLs in `index.html` and `manifest.webmanifest` carry a `?v=X.Y` query string; bump it if an icon changes. `sw.js` is network-first with a cache fallback (so updates show on the next load); it pre-caches the `SHELL` list, so add any new asset there.

## Architecture of index.html

Layout, top to bottom: `<style>`, header (the top bar in Video Wiring's order: brand, show name, New/Open/Save, Export menu (share this tab, share the show, print power sheet), Account (on bohtools.com: "Sign in", or the signed-in person's name with a status dot, from the shared module's `watchAccount`), Options, Help; then the calculators as a segmented tab strip), the Options window (`#opt-dlg`, laid out like Video Wiring's: Theme dark/light/system (dark by default; on bohtools.com it is the site-wide `bohtools:theme` setting, shared with the homepage and the other tools, with `avcalc:theme` as the copy for anywhere else), Shows folder and Save as on bohtools.com, Saved shows elsewhere, Share the whole show, Reset with its question inside the window), the Help window (`#help-dlg`, Video Wiring's layout: quick start, then a searchable reference with a topic per calculator; it opens on the calculator you're on, and the ? key opens it; keep its topics in step when a calculator changes), one `<section class="view" id="v-<name>">` per tab (marked with `<!-- ===== NAME ===== -->`), then one script with sections marked `/* ---- NAME ---- */`.

**Tabs and calculators.** `VIEWS` lists the tab ids and `show(v)` toggles `#v-<id>` (tab/hash routing). `CALC` maps a tab to its recalculation function (`calcStorage`, `calcProjector`, `calcScaling`, ...). Calculators are pure DOM reads (`num('id')`) to DOM writes; inputs marked `data-p` are persisted and wired to re-run their tab's `CALC` function (see "shared wiring" at the bottom of the script).

**Persistence.** Everything lives in `localStorage` under `avcalc:*` via the `store.get/set` helper: `inputs` (all `data-p` values keyed by element id), `power` (power lists), `pix` (pixel surfaces), `dept`, `svc`, `pxunit`, `tab`, `theme`, `shows`, `show` and a few small UI keys. Anything new that should be remembered must either be a `data-p` element or use `store`.

**Shared BOHtools New / Open / Save.** On bohtools.com (bohtools.com/avcalcs/) the end of the script loads `/shared/bohtools-shows.js` from the BOHtools site and, if it loads, hides the Shows button and shows New / Open / Save / Share (`#bt-shows`) instead: the same buttons and windows as every BOHtools tool, saving `.avshow.json` files (one show each) to the person's BOHtools account when signed in and approved, otherwise to a shows folder on the computer or a download. The old in-browser `shows` list is listed in its Open window ("Saved in this browser (from before)") to open or move to the account. `store.set` tells it about changes (the unsaved dot); after opening or starting a show the page reloads with a `sessionStorage` flag (`showFlag`). Anywhere else (GitHub Pages, a downloaded file) the import fails and the Shows button below works as before.

**Shows, share links, files.** A "show" is a snapshot of all `avcalc:*` keys except `NOT_SHOW` (`theme, tab, shows, show`). `snapshot()` / `writeState()` / `clearShowState()` handle it. Share links are `?s=<base64url JSON>` and are consumed in `readLink()` at the very top of the script, before any state is read; `{k:'show'}` replaces everything, otherwise it merges one tab. Show files are `.avshow.json` (`{app, type:'shows', version, shows:[{name, saved, data}]}`). Reset keeps saved shows. When you add stored state, decide whether it belongs in `NOT_SHOW`.

**Power tab data model.** `power[dept] = {sv:[{n, r208, r120}, ...]}` for dept in `video|audio|lighting`, up to `MAX_SVC` services each, with `svcI[dept]` the active index. `normPower()` migrates older shapes (single `{r208, r120}`) and runs on every load, so any code path that writes `power` raw (share-link import, show load) is safe. `deptTotals(svc)` and `legLoads(svc)` take a service object. `legLoads` places each unit on a leg or leg pair (greedy, busiest-leg minimising) and returns the per-row placement the UI, print sheet and share text all use. The service rating is busiest leg / 0.8 (NEC continuous load).

**Res Scaling and EDID export.** `cvtTiming()` generates VESA CVT reduced-blanking timing; `pixelClock()` and the table's Aquilon capacity badges derive from it, and `buildEdid()` writes the same timing into a binary EDID, so the table and exported files always agree. Supported connectors are HDMI 2.0 (max 600 MHz), DP 1.2 (about 720 MHz) and DP 1.4 (about 1,080 MHz), 8-bit RGB only; HDMI 2.1 is deliberately unsupported. Formats that do not fit a base-block DTD (over 4,095 px) go in a DisplayID extension with a 1080p60 fallback in the base block; the HDMI variant adds a block map. Change any EDID byte layout only with `edid-decode` verification.

**LED Wall tab.** `calcLed()` turns one panel type (`LED_PANELS` presets Diamond 2.6 and Graphite 2.6, or Custom; the preset spec fields are disabled and re-filled on every `calcLed()`, only Custom is editable; Graphite can add one row of half panels, `LED_GRAPHITE_HALF`) plus a panel count or target size into resolution, size, weight, power and processor fit. The processing readout says how many processors and boxes are needed: whole panels are packed onto outputs, boxes = outputs / `perBox`, processors = max(pixels / total capacity, boxes / boxes per processor). For SX40 + XD (`LED_SX40`: 9M px per SX40, 10 outputs per XD, 4 XDs per SX40 with no daisy chaining) per-output capacity is 525k px at 8-bit 60 Hz scaled by `8/bits x 60/fps` (10-bit is the default) (`ledPortCap`, an estimate; replace with Brompton's table if you have it). Redundancy is a full 1:1 backup: XD redundancy (on by default) doubles the boxes and the backup boxes count toward the processors' outputs; processor redundancy (off by default) doubles the processors only. Custom takes the equivalent numbers by hand. Its "Send to Power" button writes a service named LED into `power[dept]` (panels, plus SX40/XD rows including backups on the 120V list at `LED_GEAR_W` watts, for SX40 + XD only), and "Send to Res Scaling" fills `#sc-h`/`#sc-v` (and `#sc-hz` for 60/30 Hz), then each calls `show()`. The ROE panel figures were read from ROE's own spec PDFs; the Brompton figures came from datasheet text quoted in search results because Brompton's site was unreachable, so re-check them against the current Brompton datasheets if precision matters.

**UI helpers worth reusing.** `twoTap(btn, action)` is the two-tap confirm used for destructive buttons on the calculators (Reset everything asks inside the Options window instead) (the page has no `confirm()` dialogs). `toast(msg)`, `<dialog class="sheet">` for Shows/Share, `unit()`, `fx()`/`fa()` number formatters, and the `.ro` (readout), `.panel`, `.field`, `.btn`, `.pill` styles. Colour tokens are CSS variables with light and dark sets (`prefers-color-scheme` plus `[data-theme]`); use the tokens, not literal colours.

## Data you may need to keep correct

Reference values are hardcoded in the script and verified against manufacturer and standards sources: ProRes/H.264 bitrates (`CODECS`), device wattages (`LIB208`, `LIB120G`; maximum ratings), projector and camera-lens libraries, and the cabling tables in the `v-cables` section. Storage uses decimal GB (divide by 1000) and scales long-GOP codecs by `(fps/29.97)^log2(1.5)`, ProRes linearly.
