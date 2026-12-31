import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import ContentApp, { PANEL_OPEN_EVENT } from '../entrypoints/playstash.content/app';
import { PlayerMenuApp } from '../entrypoints/playstash.content/player-menu';
import { installMenuSave } from '../lib/menu-save';
import { PLAYER_TOOLS_ENABLED_KEY, pickPlayerElement, sendPlayerToolsEnabled } from '../lib/player';
import { THEME_STORAGE_KEY, type Theme } from '../lib/theme';
import { parseYouTubeContext, type YouTubeContext } from '../lib/youtube';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function playlistMark(rail = false): SVGElement {
  const svg = svgElement('svg', { viewBox: '0 0 32 32', fill: 'none', 'aria-hidden': 'true' });
  const tile = () =>
    svgElement('rect', {
      x: '9',
      y: '3.5',
      width: '19.5',
      height: '19.5',
      rx: '6',
      stroke: 'currentColor',
      'stroke-width': '2.2',
    });
  const front = () =>
    svgElement('rect', { x: '3.5', y: '9', width: '21', height: '19.5', rx: '6', fill: 'currentColor' });

  if (rail) {
    const defs = svgElement('defs');
    const mask = svgElement('mask', { id: 'playstash-rail-play-cutout' });
    mask.append(
      svgElement('rect', { width: '32', height: '32', fill: '#fff' }),
      svgElement('path', {
        d: 'M11.3 14.8c0-.9 1-1.5 1.8-1l7 4.1c.8.5.8 1.6 0 2.1l-7 3.9c-.8.4-1.8-.1-1.8-1v-8.1Z',
        fill: '#000',
      }),
    );
    defs.append(mask);
    const group = svgElement('g', { mask: 'url(#playstash-rail-play-cutout)' });
    group.append(tile(), front());
    svg.append(defs, group);
    return svg;
  }

  svg.append(
    tile(),
    front(),
    svgElement('path', {
      d: 'M11.3 14.8c0-.9 1-1.5 1.8-1l7 4.1c.8.5.8 1.6 0 2.1l-7 3.9c-.8.4-1.8-.1-1.8-1v-8.1Z',
      fill: '#C73612',
    }),
  );
  return svg;
}

const SHORTS_ACTION_CSS = `
:host {
  width: 48px;
  height: 78px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: auto;
}
button {
  width: 48px;
  height: 48px;
  flex: none;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ps-rail-bg, rgba(0, 0, 0, 0.05));
  color: var(--ps-rail-fg, #0f0f0f);
  cursor: pointer;
  transition: background-color 120ms ease, transform 120ms ease;
  -webkit-tap-highlight-color: transparent;
}
button:hover {
  background: color-mix(in srgb, var(--ps-rail-bg, rgba(0, 0, 0, 0.05)) 78%, var(--ps-rail-fg, #0f0f0f) 22%);
}
button:active { transform: scale(0.96); }
button:focus-visible { outline: 2px solid #1b6dd8; outline-offset: 2px; }
svg { width: 24px; height: 24px; display: block; pointer-events: none; }
.label {
  margin-top: 4px;
  color: var(--ps-rail-label, var(--ps-rail-fg, #0f0f0f));
  font-family: var(--ps-rail-font, Roboto, Arial, sans-serif);
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
}
`;

const ACTION_BUTTON_CSS = `
:host { display: inline-flex; align-items: center; align-self: center; flex: 0 0 auto; }
button {
  width: 40px;
  height: 40px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #c73612;
  color: #fff9f0;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 1px 2px rgba(0, 0, 0, 0.22);
  transition: background-color 150ms ease, transform 150ms ease;
  -webkit-tap-highlight-color: transparent;
}
button:hover { background: #a62a0c; }
button:active { transform: scale(0.94); }
button:focus-visible { outline: 2px solid #1f56d6; outline-offset: 2px; }
svg { width: 22px; height: 22px; display: block; pointer-events: none; }
:host([data-player]) button { width: 48px; height: 40px; padding: 4px 0; border-radius: 20px; background: none; box-shadow: none; color: #fff; opacity: 0.9; }
:host([data-player]) button:hover { background: rgba(255, 255, 255, 0.1) content-box; opacity: 1; }
:host([data-player]) svg { width: 24px; height: 24px; }
`;

const FLOATING_BUTTON_CSS = `
button {
  height: 46px;
  margin: 0;
  padding: 0 16px 0 12px;
  border: 0;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #c73612;
  color: #fff9f0;
  cursor: pointer;
  box-shadow: 0 12px 28px -12px rgba(0, 0, 0, 0.6), 0 2px 6px rgba(0, 0, 0, 0.22);
  transition: background-color 150ms ease, transform 150ms ease;
  -webkit-tap-highlight-color: transparent;
}
button:hover { background: #a62a0c; }
button:active { transform: scale(0.96); }
button:focus-visible { outline: 3px solid #1f56d6; outline-offset: 3px; }
svg { width: 22px; height: 22px; display: block; pointer-events: none; flex: 0 0 auto; }
span {
  font: 600 13px/1 "Geist Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: -0.01em;
}
`;

function iconNode(rail = false): SVGElement {
  return playlistMark(rail);
}

function createActionButton(kind: 'video' | 'playlist'): HTMLElement {
  const host = document.createElement('span');
  host.id = 'playstash-action-host';
  host.style.cssText = `display:inline-flex;align-items:center;justify-content:center;align-self:center;flex:0 0 auto;width:${kind === 'video' ? 48 : 40}px;height:40px;`;
  if (kind === 'video') host.dataset.player = '';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = ACTION_BUTTON_CSS;
  shadow.append(style);
  const button = document.createElement('button');
  button.type = 'button';
  const label = kind === 'playlist' ? 'Import playlist to Playstash' : 'Save to Playstash';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(iconNode(kind === 'video'));
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent(PANEL_OPEN_EVENT));
  });
  shadow.append(button);
  return host;
}

function createFloatingButton(): HTMLElement {
  const host = document.createElement('div');
  host.id = 'playstash-floating-host';
  host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147482500;display:block;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = FLOATING_BUTTON_CSS;
  shadow.append(style);
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Open Playstash');
  button.title = 'Open Playstash';
  const label = document.createElement('span');
  label.textContent = 'Playstash';
  button.append(iconNode(), label);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent(PANEL_OPEN_EVENT));
  });
  shadow.append(button);
  const syncFullscreen = () => {
    const fullscreen = document.fullscreenElement ?? (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
    host.style.display = fullscreen ? 'none' : 'block';
  };
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('webkitfullscreenchange', syncFullscreen);
  syncFullscreen();
  return host;
}

function createShortsActionHost(): HTMLElement {
  const host = document.createElement('div');
  host.id = 'playstash-shorts-action-host';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = SHORTS_ACTION_CSS;
  shadow.append(style);
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Open Playstash');
  button.title = 'Open Playstash';
  button.append(iconNode(true));
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = 'Playstash';
  shadow.append(button, label);
  for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel'] as const) {
    button.addEventListener(type, (event) => event.stopPropagation());
  }
  button.addEventListener('click', (event) => {
    event.preventDefault();
    window.dispatchEvent(new CustomEvent(PANEL_OPEN_EVENT));
  });
  return host;
}

function placeActionHost(container: HTMLElement, host: HTMLElement, kind: YouTubeContext['kind']): void {
  if (kind === 'video') {
    const settings = container.querySelector<HTMLElement>('.ytp-settings-button');
    if (settings?.parentElement === container) {
      container.insertBefore(host, settings);
      return;
    }
  }
  container.append(host);
}

function firstVisible<T extends Element>(selector: string): T | null {
  for (const element of document.querySelectorAll<T>(selector)) {
    if (element.getClientRects().length > 0) return element;
  }
  return null;
}

function findActionContainer(context: YouTubeContext): HTMLElement | null {
  if (context.kind === 'video') {
    return (
      firstVisible<HTMLElement>('#movie_player .ytp-right-controls-left') ??
      firstVisible<HTMLElement>('#movie_player .ytp-right-controls') ??
      null
    );
  }
  if (context.kind === 'playlist') {
    return (
      firstVisible<HTMLElement>('ytd-browse[page-subtype="playlist"] yt-page-header-view-model .ytFlexibleActionsViewModelActionRow') ??
      firstVisible<HTMLElement>('ytd-playlist-header-renderer #top-level-buttons-computed') ??
      null
    );
  }
  return null;
}

function linearChannel(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

async function resolveInitialTheme(): Promise<Theme> {
  try {
    const stored = await browser.storage.local.get(THEME_STORAGE_KEY);
    const value = stored[THEME_STORAGE_KEY];
    if (value === 'light' || value === 'dark') return value;
  } catch {
    // Fall through to the page or system preference.
  }

  const app = document.querySelector('ytd-app');
  const match = app ? getComputedStyle(app).backgroundColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/) : null;
  if (match) {
    const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])].map((value) => linearChannel(value / 255));
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance < 0.35 ? 'dark' : 'light';
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// YouTube sees shadow host, not input, so hotkeys fire while typing
function isolateKeys(shadow: ShadowRoot): void {
  for (const type of ['keydown', 'keyup', 'keypress']) shadow.addEventListener(type, (event) => event.stopPropagation());
}

export async function mountContentUi(css: string): Promise<void> {
  if (document.getElementById('playstash-userscript-panel-host')) return;
  const initialTheme = await resolveInitialTheme();

  const panelHost = document.createElement('div');
  panelHost.id = 'playstash-userscript-panel-host';
  panelHost.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:block;pointer-events:none;';
  const panelShadow = panelHost.attachShadow({ mode: 'open' });
  isolateKeys(panelShadow);
  const panelStyle = document.createElement('style');
  panelStyle.textContent = css;
  const panelContainer = document.createElement('div');
  panelContainer.style.pointerEvents = 'none';
  panelShadow.append(panelStyle, panelContainer);
  document.body.append(panelHost);
  createRoot(panelContainer).render(<ContentApp initialTheme={initialTheme} showPlayerToolsToggle />);
  installMenuSave();

  const menuHost = document.createElement('playstash-player-menu');
  menuHost.setAttribute('data-player-tools-disabled', 'true');
  const menuShadow = menuHost.attachShadow({ mode: 'open' });
  isolateKeys(menuShadow);
  const menuStyle = document.createElement('style');
  menuStyle.textContent = `${css}\n:host { position: absolute !important; inset: 0 !important; display: block !important; z-index: 70 !important; pointer-events: none !important; }\n:host([data-player-tools-disabled="true"]) { display: none !important; }`;
  const menuContainer = document.createElement('div');
  menuContainer.style.pointerEvents = 'none';
  for (const type of [
    'click',
    'dblclick',
    'mousedown',
    'mouseup',
    'pointerdown',
    'pointerup',
    'touchstart',
    'touchend',
    'wheel',
    'contextmenu',
  ] as const) {
    menuContainer.addEventListener(type, (event) => event.stopPropagation());
  }
  menuShadow.append(menuStyle, menuContainer);
  createRoot(menuContainer).render(<PlayerMenuApp />);

  let shortsActionHost: HTMLElement | null = null;

  function syncShortsAction() {
    if (!location.pathname.startsWith('/shorts/')) {
      shortsActionHost?.remove();
      shortsActionHost = null;
      return;
    }
    const activePlayer = pickPlayerElement(document, location.pathname);
    const renderer =
      activePlayer?.closest<HTMLElement>('ytd-reel-video-renderer') ??
      document.querySelector<HTMLElement>('ytd-reel-video-renderer');
    const rail =
      renderer?.querySelector<HTMLElement>('reel-action-bar-view-model') ??
      document.querySelector<HTMLElement>('reel-action-bar-view-model');
    if (!rail) {
      shortsActionHost?.remove();
      return;
    }
    if (!shortsActionHost) shortsActionHost = createShortsActionHost();
    const children = [...rail.children];
    const remix = children.find((el) => el.textContent?.trim() === 'Remix' && el.querySelector('button')) ?? null;
    const pivot = children.find((el) => el.tagName === 'PIVOT-BUTTON-VIEW-MODEL') ?? null;
    if (remix) {
      if (shortsActionHost.previousElementSibling !== remix) remix.after(shortsActionHost);
    } else if (pivot) {
      if (shortsActionHost.nextElementSibling !== pivot) rail.insertBefore(shortsActionHost, pivot);
    } else if (shortsActionHost.parentElement !== rail) {
      rail.append(shortsActionHost);
    }
    const share = children.find((el) => el.textContent?.trim() === 'Share') ?? null;
    const sampleButton =
      share?.querySelector<HTMLElement>('button') ?? rail.querySelector<HTMLElement>('button:not([disabled])');
    if (sampleButton) {
      const style = getComputedStyle(sampleButton);
      if (style.backgroundColor) shortsActionHost.style.setProperty('--ps-rail-bg', style.backgroundColor);
      if (style.color) shortsActionHost.style.setProperty('--ps-rail-fg', style.color);
    }
    const sampleLabel =
      share?.querySelector<HTMLElement>('.ytSpecButtonShapeWithLabelLabel span') ??
      share?.querySelector<HTMLElement>('.ytSpecButtonShapeWithLabelLabel');
    if (sampleLabel) {
      const style = getComputedStyle(sampleLabel);
      if (style.color) shortsActionHost.style.setProperty('--ps-rail-label', style.color);
      if (style.fontFamily) shortsActionHost.style.setProperty('--ps-rail-font', style.fontFamily);
    }
  }

  function syncMenuHost() {
    syncShortsAction();
    const activePlayer = pickPlayerElement(document, location.pathname);
    if (!activePlayer) return;
    const mountTarget = activePlayer.closest<HTMLElement>('ytd-reel-video-renderer') ?? activePlayer;
    if (menuHost.parentElement !== mountTarget) mountTarget.append(menuHost);
  }
  syncMenuHost();

  function applyPlayerToolsEnabled(enabled: boolean) {
    sendPlayerToolsEnabled(enabled);
    menuHost.setAttribute('data-player-tools-disabled', enabled ? 'false' : 'true');
    if (enabled) syncMenuHost();
  }

  const onStorageChanged: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, areaName) => {
    if (areaName !== 'local') return;
    const change = changes[PLAYER_TOOLS_ENABLED_KEY];
    if (change) applyPlayerToolsEnabled(change.newValue === true);
  };
  browser.storage.onChanged.addListener(onStorageChanged);
  browser.storage.local
    .get(PLAYER_TOOLS_ENABLED_KEY)
    .then((stored) => applyPlayerToolsEnabled(stored[PLAYER_TOOLS_ENABLED_KEY] === true))
    .catch(() => applyPlayerToolsEnabled(false));

  let actionHost: HTMLElement | null = null;
  let actionKey = '';
  let floatingHost: HTMLElement | null = null;

  function sync() {
    syncMenuHost();
    if (location.pathname.startsWith('/shorts/')) {
      actionHost?.remove();
      actionHost = null;
      actionKey = '';
      floatingHost?.remove();
      return;
    }
    shortsActionHost?.remove();
    shortsActionHost = null;
    const context = parseYouTubeContext(location.href);
    const container = findActionContainer(context);

    if (container && context.kind !== 'other') {
      const key = context.kind === 'video' ? `video:${context.videoId}` : `playlist:${context.playlistId}`;
      if (actionHost && actionKey === key) {
        if (actionHost.parentElement !== container) placeActionHost(container, actionHost, context.kind);
        floatingHost?.remove();
        return;
      }
      actionHost?.remove();
      // Watch-page buttons need a leading margin; playlist action wrappers already include trailing spacing.
      actionHost = createActionButton(context.kind);
      actionKey = key;
      placeActionHost(container, actionHost, context.kind);
      floatingHost?.remove();
      return;
    }

    actionHost?.remove();
    actionHost = null;
    actionKey = '';
    if (!floatingHost) floatingHost = createFloatingButton();
    if (!floatingHost.isConnected) document.body.append(floatingHost);
  }

  const onNavigate = () => sync();
  window.addEventListener('yt-navigate-finish', onNavigate);
  window.addEventListener('yt-page-data-updated', onNavigate);
  window.addEventListener('popstate', onNavigate);
  window.setInterval(sync, 1200);
  window.setInterval(syncMenuHost, 500);
  window.setTimeout(sync, 400);
  sync();
}
