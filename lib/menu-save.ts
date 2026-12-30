import { parseVideoId } from './youtube';

export const PANEL_OPEN_EVENT = 'playstash:open-panel';

interface PendingMenu {
  videoId: string;
  trigger: HTMLElement | null;
  at: number;
}

const CARD_SELECTOR = [
  'yt-lockup-view-model',
  'ytm-shorts-lockup-view-model-v2',
  'ytm-shorts-lockup-view-model',
  'ytd-video-renderer',
  'ytd-compact-video-renderer',
  'ytd-grid-video-renderer',
  'ytd-reel-item-renderer',
  'ytd-rich-grid-slim-media',
  'ytd-playlist-video-renderer',
  'ytd-playlist-panel-video-renderer',
  'ytd-rich-grid-media',
].join(', ');

const ITEM_SELECTOR = 'yt-list-item-view-model, ytd-menu-service-item-renderer, tp-yt-paper-item';

let pending: PendingMenu | null = null;
let scanTimer: number | null = null;
let installed = false;

function isVisible(element: Element): boolean {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
}

function clearInjectedMenus(): void {
  for (const item of document.querySelectorAll('[data-playstash-menu-item]')) item.remove();
}

function setMenuItemLabel(item: HTMLElement): void {
  const label = item.querySelector<HTMLElement>('.ytListItemViewModelTitle, yt-formatted-string, #label, .text');
  const button = item.querySelector<HTMLElement>('button[role="menuitem"], [role="menuitem"]');
  if (label) {
    label.textContent = 'Stash';
    label.removeAttribute('is-empty');
  } else if (button) {
    button.textContent = 'Stash';
  } else {
    item.textContent = 'Stash';
  }
}

function setMenuItemIcon(item: HTMLElement): void {
  if (item.querySelector('[data-playstash-menu-icon]')) return;
  const icon = createMenuIcon();
  const oldIcon = item.querySelector<HTMLElement>('yt-icon');
  if (oldIcon) {
    const wrapper = document.createElement('span');
    wrapper.setAttribute('data-playstash-menu-icon', '');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.cssText = 'display:block;width:24px;height:24px;margin:0 12px 0 0;flex:0 0 auto;position:relative;';
    wrapper.append(icon);
    oldIcon.replaceWith(wrapper);
    return;
  }
  const iconSlot =
    item.querySelector<HTMLElement>('.yt-icon-shape > div') ??
    item.querySelector<HTMLElement>('.yt-icon-shape') ??
    item.querySelector<HTMLElement>('svg');
  icon.setAttribute('data-playstash-menu-icon', '');
  if (iconSlot) {
    if (iconSlot.matches('svg')) iconSlot.replaceWith(icon);
    else iconSlot.replaceChildren(icon);
  } else {
    item.prepend(icon);
  }
}

function videoIdFromUrl(raw: string): string | null {
  try {
    return parseVideoId(new URL(raw, window.location.href).href);
  } catch {
    return null;
  }
}

function findVideoIdForElement(element: Element): string | null {
  const card = element.closest<HTMLElement>(CARD_SELECTOR);
  if (!card) return null;
  if (card.querySelector('yt-collection-thumbnail-view-model, a[href*="/playlist?list="]')) return null;
  const links = card.querySelectorAll<HTMLAnchorElement>('a[href*="/watch?v="], a[href*="/shorts/"]');
  for (const link of links) {
    const href = link.getAttribute('href');
    const videoId = href ? videoIdFromUrl(href) : null;
    if (videoId) return videoId;
  }
  return null;
}

function menuContainer(root: HTMLElement): HTMLElement | null {
  if (root.matches('yt-list-view-model[role="menu"]')) return root;
  if (root.matches('tp-yt-paper-listbox')) return root;
  if (root.matches('ytd-menu-popup-renderer')) {
    return root.querySelector<HTMLElement>('yt-list-view-model[role="menu"], tp-yt-paper-listbox, #items');
  }
  return root.querySelector<HTMLElement>(':scope > yt-list-view-model, :scope > tp-yt-paper-listbox') ?? root;
}

function visibleMenuContainers(): HTMLElement[] {
  const containers = new Set<HTMLElement>();
  for (const root of document.querySelectorAll<HTMLElement>('[role="menu"], ytd-menu-popup-renderer')) {
    if (!isVisible(root)) continue;
    const container = menuContainer(root);
    if (container && isVisible(container)) containers.add(container);
  }
  return [...containers];
}

function directItems(container: HTMLElement): HTMLElement[] {
  return [...container.children].filter(
    (element): element is HTMLElement => element instanceof HTMLElement && element.matches(ITEM_SELECTOR),
  );
}

function menuLabel(item: HTMLElement): string {
  return (item.textContent ?? '').replace(/\s+/g, ' ').trim();
}

let iconSequence = 0;

function createMenuIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const create = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string> = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  };
  const maskId = `playstash-menu-mask-${++iconSequence}`;
  const svg = create('svg', {
    viewBox: '0 0 32 32',
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.setAttribute('style', 'pointer-events: none; display: inherit; width: 100%; height: 100%;');
  const defs = create('defs');
  const mask = create('mask', { id: maskId });
  mask.append(
    create('rect', { width: '32', height: '32', fill: '#fff' }),
    create('path', {
      d: 'M11.3 14.8c0-.9 1-1.5 1.8-1l7 4.1c.8.5.8 1.6 0 2.1l-7 3.9c-.8.4-1.8-.1-1.8-1v-8.1Z',
      fill: '#000',
    }),
  );
  defs.append(mask);
  const mark = create('g', { mask: `url(#${maskId})` });
  mark.append(
    create('rect', {
      x: '9',
      y: '3.5',
      width: '19.5',
      height: '19.5',
      rx: '6',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.2',
    }),
    create('rect', {
      x: '3.5',
      y: '9',
      width: '21',
      height: '19.5',
      rx: '6',
      fill: 'currentColor',
    }),
  );
  svg.append(defs, mark);
  return svg;
}

function closeOpenMenu(trigger: HTMLElement | null): void {
  if (trigger && trigger.getAttribute('aria-expanded') === 'true') {
    trigger.click();
    return;
  }
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }),
  );
}

function createMenuItem(template: HTMLElement): HTMLElement {
  const item = template.cloneNode(true) as HTMLElement;
  item.setAttribute('data-playstash-menu-item', '');
  item.removeAttribute('aria-selected');
  item.removeAttribute('has-separator');
  item.classList.remove('iron-selected', 'selected', 'ytListItemViewModelHidden');
  for (const selected of item.querySelectorAll('[selected], [aria-selected="true"]')) {
    selected.removeAttribute('selected');
    selected.removeAttribute('aria-selected');
  }

  setMenuItemLabel(item);

  item.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      const videoId = item.dataset.playstashVideoId;
      if (!videoId) return;
      closeOpenMenu(pending?.trigger ?? null);
      window.dispatchEvent(new CustomEvent(PANEL_OPEN_EVENT, { detail: { videoId } }));
      pending = null;
      window.setTimeout(clearInjectedMenus, 0);
    },
    true,
  );
  return item;
}

function insertItem(container: HTMLElement, item: HTMLElement): void {
  container.prepend(item);
  const refresh = () => {
    setMenuItemLabel(item);
    setMenuItemIcon(item);
  };
  refresh();
  queueMicrotask(refresh);
  window.setTimeout(refresh, 30);
}

function scanMenus(): void {
  if (!pending) return;
  if (Date.now() - pending.at > 3000) {
    pending = null;
    return;
  }
  for (const container of visibleMenuContainers()) {
    const existing = directItems(container).find((item) => item.hasAttribute('data-playstash-menu-item'));
    if (existing) {
      if (existing.dataset.playstashVideoId !== pending.videoId) {
        existing.dataset.playstashVideoId = pending.videoId;
      }
      continue;
    }
    const items = directItems(container);
    if (items.length === 0) continue;
    const template =
      items.find((entry) => /save to playlist/i.test(menuLabel(entry))) ??
      items.find((entry) => /share/i.test(menuLabel(entry))) ??
      items[items.length - 1];
    if (!template) continue;
    const item = createMenuItem(template);
    item.dataset.playstashVideoId = pending.videoId;
    insertItem(container, item);
  }
}

function scheduleScan(delay = 0): void {
  if (scanTimer !== null) return;
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    scanMenus();
  }, delay);
}

export function installMenuSave(): void {
  if (installed) return;
  installed = true;

  document.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-playstash-menu-item]')) return;
      pending = null;
      clearInjectedMenus();
    },
    true,
  );

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        pending = null;
        return;
      }
      if (target.closest('[data-playstash-menu-item]')) return;
      clearInjectedMenus();
      pending = null;
      const trigger = target.closest<HTMLElement>('button, tp-yt-paper-icon-button, yt-icon-button, [role="button"]');
      if (!trigger) return;
      const label = `${trigger.getAttribute('aria-label') ?? ''} ${trigger.getAttribute('title') ?? ''}`;
      if (!/more actions|action menu|more options/i.test(label)) return;
      const videoId = findVideoIdForElement(trigger);
      if (!videoId) return;
      pending = { videoId, trigger, at: Date.now() };
      scheduleScan(0);
      window.setTimeout(() => scheduleScan(0), 80);
      window.setTimeout(() => scheduleScan(0), 220);
    },
    true,
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return;
      pending = null;
      window.setTimeout(clearInjectedMenus, 0);
    },
    true,
  );

  const observer = new MutationObserver(() => {
    if (!pending || Date.now() - pending.at > 3000) return;
    scheduleScan(0);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden', 'aria-hidden'],
  });
}
