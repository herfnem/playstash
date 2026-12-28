# Playstash

A local-first YouTube playlist manager for Chrome and Firefox. Save videos and public playlists into tidy collections that live in your browser. No account, no sign-in, no cloud.

[Live site](https://herfnem.github.io/playstash/) · [Releases](https://github.com/herfnem/playstash/releases) · [Issues](https://github.com/herfnem/playstash/issues)

![Playstash library](docs/screenshots/library-playlist.png)

## What it does

- **Save from YouTube itself.** A Playstash button appears in the YouTube action row on watch pages and public playlist pages. It opens a side panel for saving the current video, importing the current playlist, or browsing your library without leaving YouTube.
- **Save from the toolbar popup.** Open the popup on any video tab to add it to a playlist with one click. If the tab is not a YouTube video, paste a link instead.
- **Build a local library.** Create, rename, delete, and color-code playlists with cover collages that adapt to 0, 1, 2, 3, or 4+ videos.
- **Import public YouTube playlists.** Paste a playlist URL or ID and Playstash imports up to 1,000 videos as an editable local copy, keeping the original YouTube title. No OAuth, user API key, or YouTube login is involved.
- **Play and organize.** Play all or shuffle through YouTube's temporary queue, reorder videos with drag or arrow buttons, filter by title or channel, and undo a removal from the toast.
- **Back up everything.** Export the whole library as JSON and restore it later.
- **Works in light and dark themes.** The theme syncs across the popup, library tab, and in-page YouTube panel.

| YouTube panel | Popup |
| --- | --- |
| ![Playstash panel on YouTube](docs/screenshots/youtube-panel.png) | ![Playstash popup](docs/screenshots/popup.png) |

| Empty library | Imported playlist |
| --- | --- |
| ![Empty library](docs/screenshots/library-empty.png) | ![Imported YouTube playlist](docs/screenshots/library-imported.png) |

## Install

Prebuilt packages are attached to [GitHub Releases](https://github.com/herfnem/playstash/releases/latest):

- Chrome / Chromium:
  - [Unpacked archive](https://github.com/herfnem/playstash/releases/download/v1.0.1/playstash-1.0.1-chrome.zip) (recommended)
  - [Signed CRX](https://github.com/herfnem/playstash/releases/download/v1.0.1/playstash-1.0.1-chrome.crx)
- Firefox 140+:
  - [XPI package](https://github.com/herfnem/playstash/releases/download/v1.0.1/playstash-1.0.1-firefox.xpi) (AMO-signed when signing secrets are configured, otherwise unsigned)
  - [ZIP archive](https://github.com/herfnem/playstash/releases/download/v1.0.1/playstash-1.0.1-firefox.zip)
For local builds, `pnpm build` writes unpacked extensions to `.output/chrome-mv3/` and `.output/firefox-mv2/`. `pnpm zip` builds both browsers, packs the Chrome `.crx` with the CRX3 key, and creates the Firefox `.xpi` in `.output/`.

### Chrome / Chromium

1. Download and unzip the Chrome archive.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder (or `.output/chrome-mv3` from a local build).
5. Pin Playstash to the toolbar. Open a YouTube video and use either the toolbar popup or the orange button in the video's action row.

The signed `.crx` is packed and signed with Playstash's own CRX3 key (extension ID `jjhkmbpgdhbikbdmbolbgapakdeeecok`). It is not a Chrome Web Store package, so Chrome may block direct installs on Windows and macOS, and self-hosted CRX installs usually need enterprise policy, Linux preferences, or developer mode. The unpacked archive is the simplest route.

### Firefox

For development and temporary use:

1. Download the Firefox `.xpi` or `.zip`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**.
4. Select the downloaded `.xpi` or `.zip`, or `manifest.json` inside `.output/firefox-mv2` from a local build.

A Firefox XPI is only fully signed when it comes from addons.mozilla.org. Release builds are signed automatically when the `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` repository secrets are configured; otherwise the `.xpi` is the unsigned package and works only as a temporary add-on or in Firefox builds that allow unsigned add-ons. Temporary add-ons stay installed until Firefox restarts. Permanent installs need AMO signing (listed or unlisted).

## Using Playstash

- **Toolbar popup:** Shows the current YouTube video and your playlists. Click a playlist row to save or remove the video. Use **New playlist** to create one and save the current video to it in the same step.
- **In-page YouTube panel:** Click the orange Playstash button in the action row. The **Save** tab handles the current video or playlist. The **Library** tab browses playlists, plays individual videos, starts Play all/Shuffle, and expands playlists inline.
- **Full library tab:** Click **Library** in the popup or the arrow button in the panel header. This is where you can edit playlists, reorder videos, filter, delete, and manage backups.
- **Importing a playlist:** A YouTube watch link is treated as a video. Use a `youtube.com/playlist?list=…` link (or a playlist ID starting with `PL`, `OLAK5uy_`, etc.) in **Import**.
- **Play all / Shuffle:** Playstash opens YouTube's `watch_videos` link, which queues up to 50 videos in a temporary playlist. Shuffle mixes the full playlist before selecting up to 50.
- **Backup and restore:** The sidebar footer's **Backup & restore** dialog exports every playlist to a single JSON file. Restoring appends playlists with fresh local IDs.

## How it works

- The library is stored in `browser.storage.local` under `playstash:library:v1`. Popup, library tab, and YouTube pages all subscribe to storage changes, so they update live.
- The background script talks to YouTube's public InnerTube endpoints through `youtubei.js`. No YouTube cookies or account credentials are used.
- YouTube returns `403` to InnerTube requests that carry an extension `Origin` header. In Chrome, a narrow `declarativeNetRequest` rule removes `Origin` only for `www.youtube.com/youtubei/*`. In Firefox, a `webRequest` listener does the same. No other requests are touched.
- The YouTube UI is rendered into a shadow root, so its Tailwind styles and CSS variables do not leak into YouTube and YouTube's styles do not leak into Playstash. Injected action buttons use their own small shadow roots.
- Tailwind's spacing, type, and radius tokens are pinned to pixels inside the YouTube shadow root because YouTube sets a 10px root font size, which would otherwise shrink every `rem`-based value.

### Permissions

| Permission | Why |
| --- | --- |
| `storage` | Save the library, theme, and settings locally. |
| `activeTab` | Read the active tab's URL/title after you click the toolbar button, so the popup can offer to save the current video. |
| `https://www.youtube.com/*` | Load public video/playlist metadata in the background, inject the in-page UI, and apply the narrow request-header rule. |
| `declarativeNetRequestWithHostAccess` (Chrome) | Remove the extension `Origin` header for InnerTube requests. |
| `webRequest`, `webRequestBlocking` (Firefox MV2) | Same header adjustment for Firefox. |

Playstash does not request `tabs`, `cookies`, identity, or broad host permissions.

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
pnpm build          # Production builds for Chrome and Firefox
pnpm zip            # Build zips plus signed Chrome CRX and Firefox XPI in .output/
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
- `release.yml`: runs on `v*` tags or manual dispatch. It checks the tag against `package.json`, runs typecheck and tests, builds zips with `pnpm zip`, packs and signs the Chrome `.crx`, signs the Firefox `.xpi` through AMO when credentials are configured, and publishes a GitHub Release with CRX, XPI, and ZIP assets.

Signing secrets and keys:

- `CRX_PRIVATE_KEY`: PEM private key used by `crx3` to sign the Chrome `.crx`. The local copy lives at `.keys/playstash.pem` and is gitignored. The public key fixes the extension ID, so keep this key stable across releases. Losing it means a new extension ID.
- `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`: add-on API credentials from addons.mozilla.org. When present, the release workflow runs `pnpm sign:xpi` with `--channel unlisted` and uploads the AMO-signed `.xpi`. Without them, the release uploads an unsigned `.xpi` and emits a workflow warning. Add them and re-run a release with:

  ```bash
  gh secret set AMO_JWT_ISSUER -R herfnem/playstash
  gh secret set AMO_JWT_SECRET -R herfnem/playstash
  gh workflow run release.yml --ref v1.0.1
  ```

`pages.yml` deploys `docs/` to GitHub Pages on pushes to `main` that touch `docs/`, or by manual dispatch.

To cut a release:

```bash
# bump "version" in package.json, update versioned download links in README.md and docs/index.html
git tag v1.0.1
git push origin main
git push origin v1.0.1
```

### Project layout

```text
assets/app.css                       Tailwind v4 theme, tokens, shared styles
components/                          Shared React UI (logo, covers, dialogs, toast, save controls)
entrypoints/
  background.ts                      Message handler, metadata lookup, playlist import
  popup/                             Toolbar popup
  library/                           Full library tab and dialogs
  playstash.content/                 YouTube content script, panel app, action buttons
lib/
  youtube.ts                         URL parsing, queue builder, item normalization
  library.ts / use-library.ts        Storage mutations and React subscription
  schema.ts / backup.ts              Validation, limits, JSON backup format
  messages.ts / navigation.ts        Background messaging and tab helpers
  theme.ts                           Shared light/dark preference
public/
  icon/                              Extension icons
  rules/youtube-origin.json          Chrome DNR header rule
docs/                                GitHub Pages landing page, fonts, and screenshots
scripts/                             CRX packing, XPI packaging, and AMO signing helpers
.github/workflows/                   CI, tag release, and Pages deployment
tests/                               Vitest suites for parsing, schema, backup, formatting
```

## Limits and notes

- Public and unlisted videos/playlists work. Private playlists and videos that require sign-in cannot be read without an account, which is intentional.
- Playlist imports are capped at 1,000 videos per playlist, and a playlist can hold up to 2,000 videos locally.
- YouTube's public endpoints and page markup are not a stable API. If YouTube changes its layout or request rules, the selectors and import logic may need an update.
- Everything is stored in the current browser profile. Clearing extension data removes the library unless you exported a backup.

## License

MIT. See [LICENSE](LICENSE).
