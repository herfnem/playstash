import '../../assets/app.css';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { THEME_STORAGE_KEY, type Theme } from '../../lib/theme';
import type { YouTubeContext } from '../../lib/youtube';
import { parseYouTubeContext } from '../../lib/youtube';
import ContentApp, { PANEL_OPEN_EVENT } from './app';

const ICON_MARKUP = `
<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect x="9" y="3.5" width="19.5" height="19.5" rx="6" stroke="currentColor" stroke-width="2.2"/>
  <rect x="3.5" y="9" width="21" height="19.5" rx="6" fill="currentColor"/>
  <path d="M11.3 14.8c0-.9 1-1.5 1.8-1l7 4.1c.8.5.8 1.6 0 2.1l-7 3.9c-.8.4-1.8-.1-1.8-1v-8.1Z" fill="#C73612"/>
</svg>`;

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

function iconNode(): SVGElement {
  const template = document.createElement('template');
  template.innerHTML = ICON_MARKUP.trim();
  return template.content.firstElementChild as SVGElement;
}

function createActionButton(kind: 'video' | 'playlist', offsetLeft: boolean): HTMLElement {
  const host = document.createElement('span');
  host.id = 'playstash-action-host';
  host.style.cssText = `display:inline-flex;align-items:center;align-self:center;flex:0 0 auto;width:40px;height:40px;margin-left:${offsetLeft ? '8px' : '0px'};`;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = ACTION_BUTTON_CSS;
  shadow.append(style);
  const button = document.createElement('button');
  button.type = 'button';
  const label = kind === 'playlist' ? 'Import playlist to Playstash' : 'Save to Playstash';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.append(iconNode());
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
  return host;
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
      firstVisible<HTMLElement>('ytd-watch-flexy ytd-watch-metadata #top-level-buttons-computed') ??
      firstVisible<HTMLElement>('ytd-watch-metadata #top-level-buttons-computed') ??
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

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  cssInjectionMode: 'ui',

  async main(ctx) {
    const initialTheme = await resolveInitialTheme();

    const ui = await createShadowRootUi(ctx, {
      name: 'playstash-panel',
      position: 'modal',
      zIndex: 2147483000,
      isolateEvents: true,
      anchor: 'body',
      onMount(container) {
        // Fixed WXT container forms a stacking context; lift it above YouTube's masthead.
        container.style.zIndex = '2147483000';
        container.style.pointerEvents = 'none';
        const root = createRoot(container);
        root.render(<ContentApp initialTheme={initialTheme} />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });
    ui.mount();

    let actionHost: HTMLElement | null = null;
    let actionKey = '';
    let floatingHost: HTMLElement | null = null;

    function sync() {
      const context = parseYouTubeContext(location.href);
      const container = findActionContainer(context);

      if (container && context.kind !== 'other') {
        const key = context.kind === 'video' ? `video:${context.videoId}` : `playlist:${context.playlistId}`;
        if (actionHost && actionKey === key) {
          if (actionHost.parentElement !== container) container.append(actionHost);
          floatingHost?.remove();
          return;
        }
        actionHost?.remove();
        // Watch-page buttons need a leading margin; playlist action wrappers already include trailing spacing.
        actionHost = createActionButton(context.kind, context.kind === 'video');
        actionKey = key;
        container.append(actionHost);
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
    ctx.addEventListener(window, 'wxt:locationchange', onNavigate);
    ctx.onInvalidated(() => {
      window.removeEventListener('yt-navigate-finish', onNavigate);
      window.removeEventListener('yt-page-data-updated', onNavigate);
      actionHost?.remove();
      floatingHost?.remove();
    });
    ctx.setInterval(sync, 1200);
    ctx.setTimeout(sync, 400);
    sync();
  },
});
