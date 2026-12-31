# Playstash

A local-first YouTube playlist manager for Chrome and Firefox, plus a Tampermonkey userscript. Save videos and YouTube playlists into tidy collections that live in your browser. No account, no sign-in, no cloud.

[Live site](https://herfnem.github.io/playstash/) · [Releases](https://github.com/herfnem/playstash/releases) · [Issues](https://github.com/herfnem/playstash/issues)

![Playstash library](docs/screenshots/library-playlist.png)

## What it does

- **Save from YouTube itself.** On watch pages the orange Playstash button sits in the player control bar just before Settings; on playlist pages it sits in the playlist header, and in Shorts it appears in the action rail below Remix. The button opens a floating bottom-right panel for saving the current video, importing the current playlist, or browsing your library without leaving YouTube.
- **Stash from video and Short menus.** Video and Short cards on recommendations, home, search, channel pages, and playlists get a **Stash** option in their three-dot menu, with the Playstash icon and without needing to scroll the menu. Playlist cards and unrelated menus are left alone.
- **Save from the toolbar popup.** Open the popup on any video tab to add it to a playlist with one click. If the tab is not a YouTube video, paste a link instead.
- **Build a local library.** Create, rename, delete, and color-code playlists with cover collages that adapt to 0, 1, 2, 3, or 4+ videos.
- **Import YouTube playlists.** Paste a playlist URL or ID, or open the playlist on YouTube, and add all its videos to a new Playstash playlist or an existing one. Public and unlisted playlists work logged out; private playlists use your existing YouTube session in this browser. Duplicates are skipped, and imports support up to 2,000 videos.
- **Play and organize.** Play all or shuffle through YouTube's temporary queue, sort by title, channel, duration, or date added, reorder with drag, arrows, or move-to-edge buttons, filter by title or channel, restore the order from before sorting until you manually change the playlist, and undo removals or sorts from the toast.
- **Tune the player without leaving YouTube.** Player tools are off by default; turn them on with the **Player tools** switch in the toolbar popup, or in the panel footer for the Tampermonkey userscript. Once enabled, on watch pages and playlists, a repeat button sits in the video control bar just before Play/Pause. Clicking it starts a full-video loop from 0 to the video length, with the A-B bar on screen and its switch on. A **Player tools** button sits beside the captions and settings buttons with speed, quality, frame, focus, and picture-in-picture controls. Edit the A-B Start/End bar for shorter loops, lock video quality across videos and playlist playback, remember playback speed, flip or rotate the frame, dim the page, and hide distractions with Focus mode. The same player buttons appear in the Shorts controls on hover, and settings carry across Shorts swipes. The **Player** tab in the Playstash panel mirrors the same controls.
- **Back up everything.** Export the whole library as JSON and restore it later.
- **Works in light and dark themes.** The theme syncs across the popup, library tab, and floating YouTube panel, and the panel header has its own theme toggle.

| YouTube panel | Popup |
| --- | --- |
| ![Playstash panel on YouTube](docs/screenshots/youtube-panel.png) | ![Playstash popup](docs/screenshots/popup.png) |

| Empty library | Imported playlist |
| --- | --- |
| ![Empty library](docs/screenshots/library-empty.png) | ![Imported YouTube playlist](docs/screenshots/library-imported.png) |

## Install

Prebuilt packages are attached to [GitHub Releases](https://github.com/herfnem/playstash/releases/latest):

- Chrome / Chromium:
  - [Unpacked archive](https://github.com/herfnem/playstash/releases/download/v1.3.3/playstash-1.3.3-chrome.zip) (recommended)
  - [Signed CRX](https://github.com/herfnem/playstash/releases/download/v1.3.3/playstash-1.3.3-chrome.crx)
- Firefox 140+:
  - [XPI package](https://github.com/herfnem/playstash/releases/download/v1.3.3/playstash-1.3.3-firefox.xpi) (AMO-signed when signing secrets are configured, otherwise unsigned)
  - [ZIP archive](https://github.com/herfnem/playstash/releases/download/v1.3.3/playstash-1.3.3-firefox.zip)
- Tampermonkey userscript:
  - [Userscript](https://github.com/herfnem/playstash/releases/download/v1.3.3/playstash-1.3.3.user.js)
For local builds, `pnpm build` writes unpacked extensions to `.output/chrome-mv3/` and `.output/firefox-mv2/`, and the userscript to `dist/playstash.user.js`. `pnpm zip` builds both browsers, packs the Chrome `.crx` with the CRX3 key, creates the Firefox `.xpi`, and copies the userscript into `.output/`.

### Chrome / Chromium

1. Download and unzip the Chrome archive.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder (or `.output/chrome-mv3` from a local build).
5. Pin Playstash to the toolbar. Open a YouTube video and use either the toolbar popup or the orange button in the player control bar.

The signed `.crx` is packed and signed with Playstash's own CRX3 key (extension ID `jjhkmbpgdhbikbdmbolbgapakdeeecok`). It is not a Chrome Web Store package, so Chrome may block direct installs on Windows and macOS, and self-hosted CRX installs usually need enterprise policy, Linux preferences, or developer mode. The unpacked archive is the simplest route.

### Firefox

For development and temporary use:

1. Download the Firefox `.xpi` or `.zip`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**.
4. Select the downloaded `.xpi` or `.zip`, or `manifest.json` inside `.output/firefox-mv2` from a local build.

A Firefox XPI is only fully signed when it comes from addons.mozilla.org. Release builds are signed automatically when the `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` repository secrets are configured; otherwise the `.xpi` is the unsigned package and works only as a temporary add-on or in Firefox builds that allow unsigned add-ons. Temporary add-ons stay installed until Firefox restarts. Permanent installs need AMO signing (listed or unlisted).

### Tampermonkey userscript

The same YouTube panel, player tools, playlist library, imports, and backups also ship as a single userscript.

1. Install [Tampermonkey](https://www.tampermonkey.net/) (or another userscript manager with `@grant none` support).
2. Open the `.user.js` file from the latest release, or run `pnpm build:userscript` and install `dist/playstash.user.js`.
3. Reload YouTube. The orange Playstash button in the player controls, **Stash** menu options, and floating fallback appear on YouTube; the full library opens at `https://www.youtube.com/playstash`.

The userscript keeps its library in YouTube-origin `localStorage` and runs in page context with no extra permissions. The toolbar popup is replaced by the floating bottom-right panel, its theme toggle, and its **Player tools** switch.

## Using Playstash

- **Toolbar popup:** Shows the current YouTube video and your playlists. Click a playlist row to save or remove the video. Use **New playlist** to create one and save the current video to it in the same step.
- **In-page YouTube panel:** Click the orange Playstash button in the player control bar (or the playlist header). The panel opens bottom-right as a floating pane with a header theme toggle, and leaves the page usable. The **Save** tab handles the current video or playlist. The **Library** tab browses playlists, plays individual videos, starts Play all/Shuffle, and expands playlists inline. The **Player** tab mirrors the in-player tools.
- **Stash from menus:** Open the three-dot menu on a video or Short card to choose **Stash** at the top of the menu. It opens the floating panel with that card's video ready to save to a playlist.
- **A-B loop:** Click the repeat icon in YouTube's control bar, just before Play/Pause. It shows the A-B bar on the video, sets Start to `0`, End to the full video length, and turns the red switch on. Edit `Start:` and `End:` in minutes and seconds to loop a shorter range. Clicking the repeat icon again hides the bar and stops the loop. For quick marking, Player tools can set A or B to the current time and also carries the whole-video **Loop this video** switch. The bar follows YouTube's controls and hides when they auto-hide.
- **Player tools:** Click the sliders icon in YouTube's control bar, just left of Settings. It opens a compact menu over the player with A-B loop, speed, quality, frame, loop, dim, focus, and picture-in-picture controls. Player settings persist across videos and playlist playback; the A-B loop resets when the video changes.
- **Shorts:** With Player tools enabled, hover a Short to reveal its controls. The repeat button and Player tools button sit on the left, before and after the Play/Pause and volume controls. Quality lock, speed, loop, flip/rotate, dim, focus, picture-in-picture, and the A-B bar all work on Shorts. Swiping to another Short keeps the saved settings, resets the A-B loop, and hides its bar until you open it again.
- **Player tools switch:** Open the Playstash toolbar popup (or the userscript panel footer) and use the **Player tools** switch. It is off by default. Turning it off removes the loop and sliders buttons, hides the A-B bar, hides the Player tab in the floating panel, restores playback speed and auto quality, and clears frame, dim, and focus changes.
- **Full library tab:** Click **Library** in the popup or the arrow button in the panel header. This is where you can edit playlists, reorder videos, filter, delete, and manage backups.
- **Importing a playlist:** A YouTube watch link is treated as a video. Use a `youtube.com/playlist?list=…` link (or a playlist ID starting with `PL`, `OLAK5uy_`, etc.) in **Import**, or open the playlist on YouTube and use the panel. Pick **New playlist** or **Existing playlist** to add every video; duplicates are skipped when adding to an existing playlist.
- **Play all / Shuffle:** Playstash opens YouTube's `watch_videos` link, which queues up to 50 videos in a temporary playlist. Shuffle mixes the full playlist before selecting up to 50.
- **Backup and restore:** The sidebar footer's **Backup & restore** dialog exports every playlist to a single JSON file. Restoring appends playlists with fresh local IDs.

## How it works

- The library is stored in `browser.storage.local` under `playstash:library:v1`. Popup, library tab, and YouTube pages all subscribe to storage changes, so they update live.
- The background script talks to YouTube's InnerTube endpoints through `youtubei.js`. When `youtube.com` cookies are present, it passes them to `youtubei.js` so private playlists load with the existing browser session; nothing is synced to Playstash servers.
- YouTube returns `403` to InnerTube requests that carry an extension `Origin` header. In Chrome, a narrow `declarativeNetRequest` rule removes `Origin` only for `www.youtube.com/youtubei/*`. In Firefox, a `webRequest` listener does the same. No other requests are touched.
- The YouTube UI is rendered into a shadow root, so its Tailwind styles and CSS variables do not leak into YouTube and YouTube's styles do not leak into Playstash. Injected action buttons use their own small shadow roots. The panel floats bottom-right with its own theme toggle.
- The content script adds **Stash** to video and Short card three-dot menus, matching both YouTube's current list-item menus and legacy menu renderers. It checks the surrounding card and excludes playlist cards, playlist headers, and unrelated menus.
- Player tools are gated by `playstash:player-tools-enabled` in extension storage, default off. While off, the MAIN-world script does not inject its style, buttons, bar, or panel, and commands other than the enable command are ignored. Turning the switch on or off applies live without reloading YouTube.
- Player tools run in a MAIN-world content script on YouTube. It targets the active player, `#movie_player` on watch pages or `#shorts-player` on Shorts, uses YouTube's player API for quality selection, listens to video events for A-B looping and speed, and stores preferences in the page's `localStorage` under `playstash:player-settings:v1`. The in-player panels and A-B bar are isolated shadow-root UIs. On watch pages the buttons use native YouTube control styling; on Shorts they use round buttons inside the Shorts hover controls and the panels mount over the Shorts renderer so captions and action buttons do not cover them.
- Tailwind's spacing, type, and radius tokens are pinned to pixels inside the YouTube shadow root because YouTube sets a 10px root font size, which would otherwise shrink every `rem`-based value.

### Permissions

| Permission | Why |
| --- | --- |
| `storage` | Save the library, theme, and settings locally. |
| `activeTab` | Read the active tab's URL/title after you click the toolbar button, so the popup can offer to save the current video. |
| `cookies` | Read `youtube.com` session cookies so signed-in imports, including private playlists, authenticate with YouTube. |
| `https://www.youtube.com/*` | Load video/playlist metadata in the background, inject the floating panel, menu item, and player tools, and apply the narrow request-header rule. |
| `declarativeNetRequestWithHostAccess` (Chrome) | Remove the extension `Origin` header for InnerTube requests. |
| `webRequest`, `webRequestBlocking` (Firefox MV2) | Same header adjustment for Firefox. |

Playstash does not request `tabs`, identity, or broad host permissions.

## Tech stack

- [WXT](https://wxt.dev/) 0.21 with React 19 and TypeScript
- pnpm 12 for dependency management and scripts
- Tailwind CSS v4 via `@tailwindcss/vite`
- [youtubei.js](https://github.com/LuanRT/YouTube.js) for public YouTube metadata
- Phosphor Icons and Fontsource variable fonts (Bricolage Grotesque, Geist, Geist Mono)
- Vitest for unit tests

## Development

Playstash uses [pnpm](https://pnpm.io/) as its package manager. The expected version is pinned in `package.json` via `packageManager`.

```bash
pnpm install
pnpm dev            # Chrome dev server
pnpm dev:firefox    # Firefox dev server
pnpm compile        # TypeScript check
pnpm test           # Vitest unit tests
pnpm build          # Production builds for Chrome, Firefox, and Tampermonkey
pnpm build:userscript  # Build dist/playstash.user.js and .output/playstash-<version>.user.js
pnpm zip            # Build zips plus signed Chrome CRX, Firefox XPI, and userscript in .output/
pnpm pack:crx       # Pack .output/playstash-<version>-chrome.crx from the Chrome zip
pnpm pack:xpi       # Copy the Firefox zip to .output/playstash-<version>-firefox.xpi
pnpm sign:xpi       # Sign the XPI through AMO (needs AMO_JWT_ISSUER + AMO_JWT_SECRET)
```

The lockfile is `pnpm-lock.yaml`. There is no `package-lock.json`; install and upgrade dependencies with pnpm.

```bash
pnpm add <package>            # runtime dependency
pnpm add -D <package>         # dev dependency
pnpm update                   # refresh dependencies within semver ranges
```

### Website

The landing page lives in `docs/` and is published with GitHub Pages at <https://herfnem.github.io/playstash/>. It is plain HTML, CSS, and a small script, with local fonts and screenshots, so no build step is required.

```bash
python3 -m http.server 4173 -d docs   # preview at http://localhost:4173
```

### CI/CD

Workflows live in `.github/workflows/`:

- `ci.yml`: runs on pushes to `main`, pull requests, and manual dispatch. It installs with `pnpm install --frozen-lockfile`, then runs `pnpm compile`, `pnpm test`, and `pnpm build`.
- `release.yml`: runs on `v*` tags or manual dispatch. It checks the tag against `package.json`, runs typecheck and tests, builds zips with `pnpm zip`, packs and signs the Chrome `.crx`, signs the Firefox `.xpi` through AMO when credentials are configured, and publishes a GitHub Release with CRX, XPI, ZIP, and userscript assets.

Signing secrets and keys:

- `CRX_PRIVATE_KEY`: PEM private key used by `crx3` to sign the Chrome `.crx`. The local copy lives at `.keys/playstash.pem` and is gitignored. The public key fixes the extension ID, so keep this key stable across releases. Losing it means a new extension ID.
- `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`: add-on API credentials from addons.mozilla.org. When present, the release workflow runs `pnpm sign:xpi` with `--channel unlisted` and uploads the AMO-signed `.xpi`. Without them, the release uploads an unsigned `.xpi` and emits a workflow warning. Add them and re-run a release with:

  ```bash
  gh secret set AMO_JWT_ISSUER -R herfnem/playstash
  gh secret set AMO_JWT_SECRET -R herfnem/playstash
  gh workflow run release.yml --ref v1.3.3
  ```

`pages.yml` deploys `docs/` to GitHub Pages on pushes to `main` that touch `docs/`, or by manual dispatch.

To cut a release:

```bash
# bump "version" in package.json, update versioned download links in README.md and docs/index.html
git tag v1.3.3
git push origin main
git push origin v1.3.3
```

### Project layout

```text
assets/app.css                       Tailwind v4 theme, tokens, shared styles
components/                          Shared React UI (logo, covers, dialogs, toast, save controls)
entrypoints/
  background.ts                      Message handler, metadata lookup, playlist import
  popup/                             Toolbar popup
  library/                           Full library tab and dialogs
  playstash.content/                 YouTube content script, floating panel app, player/action buttons
    player-panel.tsx                 Player tab in the floating panel
    player-menu.tsx                  In-player Player tools menu
  playstash-player.content.ts        MAIN-world player controller, quality lock, A-B bar, control-bar button
lib/
  youtube.ts                         URL parsing, queue builder, item normalization
  youtube-service.ts                 Metadata lookup and playlist import
  menu-save.ts                       Stash item in video and Short three-dot menus
  player.ts                          Player settings, bridge protocol, quality and time helpers
  player-controller.ts               MAIN-world player tools runtime
  library.ts / use-library.ts        Storage mutations and React subscription
  schema.ts / backup.ts              Validation, limits, JSON backup format
  messages.ts / navigation.ts        Background messaging and tab helpers
  theme.ts                           Shared light/dark preference
userscript/
  main.tsx                           Userscript entry for YouTube pages and /playstash
  browser.ts                         localStorage-backed browser.storage/messaging shim
  content-ui.tsx                     Shadow-root panel, action buttons, player menu mount
  library-ui.tsx                     Full library mount at youtube.com/playstash
public/
  icon/                              Extension icons
  rules/youtube-origin.json          Chrome DNR header rule
docs/                                GitHub Pages landing page, fonts, and screenshots
scripts/                             CRX packing, XPI packaging, AMO signing, and userscript build helpers
.github/workflows/                   CI, tag release, and Pages deployment
tests/                               Vitest suites for parsing, schema, backup, formatting, player helpers
```

## Limits and notes

- Public and unlisted playlists work logged out. Private playlists load when you are signed in to YouTube in the same browser profile; Playstash does not store your cookies or send them anywhere else.
- Playlist imports are capped at 2,000 videos per playlist, matching the local playlist limit. Existing playlists keep their remaining capacity, and extra videos are reported as skipped.
- YouTube's public endpoints and page markup are not a stable API. If YouTube changes its layout or request rules, the selectors and import logic may need an update.
- Enforced quality uses YouTube's player API and falls back to the nearest available level below the chosen one. A-B loop resets when the video changes. Focus mode and dimming apply on watch and Shorts pages only.
- Everything is stored in the current browser profile. Clearing extension data removes the library unless you exported a backup.

## License

MIT. See [LICENSE](LICENSE).
