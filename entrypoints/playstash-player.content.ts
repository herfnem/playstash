import { defineContentScript } from 'wxt/utils/define-content-script';
import {
  PLAYER_MESSAGE_SOURCE,
  PLAYER_SETTINGS_KEY,
  DEFAULT_AB_LOOP,
  DEFAULT_PLAYER_SETTINGS,
  formatSpeed,
  fromMinutesSeconds,
  isPlayerCommandMessage,
  isPlayerMenuStateMessage,
  isValidAbLoop,
  pickPlayerElement,
  qualityLabel,
  resolveQualityTarget,
  sanitizePlayerSettings,
  sendPlayerMenuToggle,
  toMinutesSeconds,
  type AbLoopState,
  type PlayerCommand,
  type PlayerSettings,
  type PlayerState,
  type PlayerStateMessage,
} from '../lib/player';

interface YouTubePlayerElement extends HTMLElement {
  getAvailableQualityLevels?: () => string[];
  getPlaybackQuality?: () => string;
  setPlaybackQualityRange?: (min: string, max: string) => void;
  setPlaybackQuality?: (quality: string) => void;
  getVideoData?: () => { video_id?: string } | null;
}

interface AbOverlay {
  host: HTMLDivElement;
  shadow: ShadowRoot;
  bar: HTMLDivElement;
  inputs: Record<'aMin' | 'aSec' | 'bMin' | 'bSec', HTMLInputElement>;
  toggle: HTMLButtonElement;
}

const PAGE_STYLE_ID = 'playstash-player-page-style';
const MENU_BUTTON_CLASS = 'playstash-ytp-button';
const SVG_NS = 'http://www.w3.org/2000/svg';
const OVERLAY_STYLE = `
.ps-bar {
  position: absolute;
  left: 10px;
  bottom: clamp(56px, 13%, 90px);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  max-width: calc(100% - 20px);
  box-sizing: border-box;
  padding: 7px 9px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: linear-gradient(180deg, rgba(38, 38, 38, 0.8), rgba(18, 18, 18, 0.72));
  color: #fff;
  font: 500 12px/1 "Geist Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  pointer-events: auto;
}
.ps-label {
  margin: 0 4px 0 0;
  white-space: nowrap;
  color: #fff;
}
.ps-num {
  width: 42px;
  height: 22px;
  padding: 0 3px;
  box-sizing: border-box;
  border-radius: 2px;
  border: 1px solid transparent;
  background: #f8f8f8;
  color: #111;
  font: 600 12px/1 "Geist Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: none;
  appearance: textfield;
  -moz-appearance: textfield;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.2);
}
.ps-num::-webkit-outer-spin-button,
.ps-num::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.ps-num:focus-visible { border-color: #ff6a3d; box-shadow: 0 0 0 2px rgba(255, 106, 61, 0.55); }
.ps-num.ps-invalid { border-color: #ff7a6b; box-shadow: 0 0 0 2px rgba(255, 138, 120, 0.45); }
.ps-colon { margin: 0 2px; color: #fff; font-size: 13px; font-weight: 700; }
.ps-gap { width: 7px; }
.ps-bar.ps-shorts {
  top: 142px;
  bottom: auto;
  left: 10px;
  padding: 7px 8px;
}
.ps-bar.ps-shorts .ps-num { width: 38px; }
.ps-toggle {
  position: relative;
  width: 36px;
  height: 20px;
  flex: none;
  margin-left: 4px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.25);
  cursor: pointer;
  transition: background-color 150ms ease;
}
.ps-toggle::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ps-toggle.on { background: #ee1414; }
.ps-toggle.on::after { transform: translateX(16px); }
.ps-toggle:disabled { opacity: 0.4; cursor: not-allowed; }
.ps-toggle:focus-visible { outline: 2px solid #ffb59a; outline-offset: 2px; }
`;

const PAGE_STYLE = `
html.playstash-cinema ytd-watch-flexy #secondary,
html.playstash-cinema #comments,
html.playstash-cinema ytd-comments {
  opacity: 0.16 !important;
  pointer-events: none !important;
  transition: opacity 200ms ease;
}
html.playstash-cinema ytd-masthead,
html.playstash-cinema #guide,
html.playstash-cinema ytd-mini-guide-renderer {
  opacity: 0.24 !important;
  transition: opacity 200ms ease;
}
html.playstash-focus ytd-watch-flexy #secondary {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
html.playstash-focus #comments,
html.playstash-focus ytd-comments,
html.playstash-focus ytd-masthead,
html.playstash-focus #guide,
html.playstash-focus ytd-mini-guide-renderer {
  display: none !important;
}
.playstash-ytp-button.ytp-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 100%;
  padding: 0;
  color: #fff;
  opacity: 0.9;
  transition: opacity 120ms ease;
}
.playstash-ytp-button.ytp-button:hover,
.playstash-ytp-button.ytp-button[aria-expanded="true"] {
  opacity: 1;
}
.playstash-ytp-button.ytp-button svg {
  display: block;
  width: 24px;
  height: 24px;
  pointer-events: none;
}
.playstash-ytp-button.ytp-button[aria-expanded="true"] svg {
  color: #ff8a5c;
}
.playstash-shorts-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex: none;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  cursor: pointer;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease;
}
.playstash-shorts-button.playstash-ytp-loop-button { margin-right: 8px; }
.playstash-shorts-button:not(.playstash-ytp-loop-button) { margin-left: 8px; }
.playstash-shorts-button:hover { background: rgba(0, 0, 0, 0.46); }
.playstash-shorts-button[aria-expanded="true"] { background: rgba(0, 0, 0, 0.56); }
.playstash-shorts-button svg {
  display: block;
  width: 24px;
  height: 24px;
  pointer-events: none;
}
.playstash-shorts-button[aria-expanded="true"] svg { color: #ff8a5c; }
.playstash-shorts-button:focus-visible { outline: 2px solid #ffb59a; outline-offset: 2px; }
`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  world: 'MAIN',
  runAt: 'document_start',

  main() {
    const root = document.documentElement;
    if (root.dataset.playstashPlayerReady === '1') return;
    root.dataset.playstashPlayerReady = '1';

    let playerToolsEnabled = false;
    let settings: PlayerSettings = loadSettings();
    let ab: AbLoopState = { ...DEFAULT_AB_LOOP };
    let player: YouTubePlayerElement | null = null;
    let video: HTMLVideoElement | null = null;
    let videoKey: string | null = null;
    let availableQualities: string[] = [];
    let actualQuality: string | null = null;
    let targetQuality: string | null = null;
    let qualityRequest: { target: string; at: number } | null = null;
    let speedIgnoreUntil = 0;
    let lastStateJson = '';
    let lastPageMode = '';
    let lastTransformKey = '';
    let boxAdjusted = false;
    let transformAdjusted = false;
    let abRaf: number | null = null;
    let overlay: AbOverlay | null = null;
    let toolsButton: HTMLButtonElement | null = null;
    let loopButton: HTMLButtonElement | null = null;
    let toolsMenuOpen = false;
    let playerObserver: MutationObserver | null = null;
    let syncTimer: number | null = null;
    let transformTimer: number | null = null;

    function loadSettings(): PlayerSettings {
      try {
        const raw = window.localStorage.getItem(PLAYER_SETTINGS_KEY);
        return raw ? sanitizePlayerSettings(JSON.parse(raw)) : { ...DEFAULT_PLAYER_SETTINGS };
      } catch {
        return { ...DEFAULT_PLAYER_SETTINGS };
      }
    }

    function saveSettings(): void {
      try {
        window.localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify(settings));
      } catch {
        // Storage can be unavailable in some privacy modes.
      }
    }

    function getPlayer(): YouTubePlayerElement | null {
      return pickPlayerElement(document, window.location.pathname) as YouTubePlayerElement | null;
    }

    function getVideo(): HTMLVideoElement | null {
      const scope = getPlayer();
      return (
        scope?.querySelector<HTMLVideoElement>('video.html5-main-video') ??
        scope?.querySelector<HTMLVideoElement>('video') ??
        null
      );
    }

    function getVideoKey(currentVideo: HTMLVideoElement | null): string {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('v');
      if (fromQuery) return fromQuery;
      if (window.location.pathname.startsWith('/shorts/')) {
        const fromPath = window.location.pathname.split('/')[2];
        if (fromPath) return fromPath;
      }
      if (typeof player?.getVideoData === 'function') {
        try {
          const fromPlayer = player.getVideoData()?.video_id;
          if (fromPlayer) return fromPlayer;
        } catch {
          // Fall through to the video source.
        }
      }
      return currentVideo?.currentSrc || window.location.pathname;
    }

    function isAdShowing(currentPlayer: YouTubePlayerElement | null): boolean {
      return Boolean(currentPlayer?.classList.contains('ad-showing') || currentPlayer?.classList.contains('ad-interrupting'));
    }

    function refreshQualityInfo(): void {
      if (!player) return;
      const api = player;
      if (typeof api.getAvailableQualityLevels === 'function') {
        try {
          const levels = api.getAvailableQualityLevels();
          if (Array.isArray(levels)) {
            availableQualities = levels.filter((level): level is string => typeof level === 'string');
          }
        } catch {
          // Keep the previous snapshot.
        }
      }
      if (typeof api.getPlaybackQuality === 'function') {
        try {
          const quality = api.getPlaybackQuality();
          if (typeof quality === 'string') actualQuality = quality === 'auto' || quality === 'unknown' ? null : quality;
        } catch {
          // Keep the previous snapshot.
        }
      }
      targetQuality = resolveQualityTarget(availableQualities, settings.quality);
    }

    function enforceQuality(force = false): void {
      if (!playerToolsEnabled || !player || !video) return;
      refreshQualityInfo();
      if (settings.quality === 'auto' || isAdShowing(player)) return;
      if (!targetQuality || typeof player.setPlaybackQualityRange !== 'function') return;
      if (!force && actualQuality === targetQuality) {
        qualityRequest = null;
        return;
      }
      const now = Date.now();
      if (!force && qualityRequest && qualityRequest.target === targetQuality && now - qualityRequest.at < 1500) return;
      try {
        player.setPlaybackQualityRange(targetQuality, targetQuality);
        player.setPlaybackQuality?.(targetQuality);
      } catch {
        // Quality changes can race with player startup; the next sync retries.
      }
      qualityRequest = { target: targetQuality, at: now };
    }

    function resetQualityToAuto(): void {
      if (!player) return;
      refreshQualityInfo();
      try {
        player.setPlaybackQualityRange?.('auto', 'auto');
        player.setPlaybackQuality?.('auto');
      } catch {
        // Ignore; auto is the safest fallback.
      }
      qualityRequest = null;
    }

    function applySpeed(force = false): void {
      if (!playerToolsEnabled || !video) return;
      const speed = settings.speed;
      if (!force && Math.abs(video.playbackRate - speed) < 0.001) return;
      try {
        if (Math.abs(video.playbackRate - speed) >= 0.001) {
          speedIgnoreUntil = Date.now() + 300;
          video.playbackRate = speed;
        }
      } catch {
        // Some players reject rate changes while switching sources.
      }
    }

    function applyLoop(): void {
      if (!playerToolsEnabled) return;
      if (video && video.loop !== settings.loop) video.loop = settings.loop;
    }

    function applyTransform(force = false): void {
      if (!playerToolsEnabled || !player || !video) return;
      const width = Math.round(player.clientWidth);
      const height = Math.round(player.clientHeight);
      if (width <= 0 || height <= 0) return;

      const prefix = `${width}x${height}:${settings.rotation}:${settings.flipX}:${settings.flipY}:`;
      const readInline = () =>
        [
          video!.style.getPropertyValue('transform'),
          video!.style.getPropertyValue('width'),
          video!.style.getPropertyValue('height'),
          video!.style.getPropertyValue('left'),
          video!.style.getPropertyValue('top'),
          video!.style.getPropertyValue('object-fit'),
        ].join('|');
      const signature = `${prefix}${readInline()}`;
      if (!force && signature === lastTransformKey) return;

      const quarterTurn = settings.rotation === 90 || settings.rotation === 270;
      if (quarterTurn) {
        video.style.setProperty('width', `${height}px`, 'important');
        video.style.setProperty('height', `${width}px`, 'important');
        video.style.setProperty('left', `${Math.round((width - height) / 2)}px`, 'important');
        video.style.setProperty('top', `${Math.round((height - width) / 2)}px`, 'important');
        video.style.setProperty('object-fit', 'contain', 'important');
        boxAdjusted = true;
      } else if (boxAdjusted) {
        video.style.setProperty('width', `${width}px`, 'important');
        video.style.setProperty('height', `${height}px`, 'important');
        video.style.setProperty('left', '0px', 'important');
        video.style.setProperty('top', '0px', 'important');
        video.style.removeProperty('object-fit');
      }

      const flipX = settings.flipX ? -1 : 1;
      const flipY = settings.flipY ? -1 : 1;
      const hasTransform = settings.rotation !== 0 || flipX === -1 || flipY === -1;
      if (hasTransform) {
        video.style.setProperty(
          'transform',
          `rotate(${settings.rotation}deg) scale(${flipX}, ${flipY})`,
          'important',
        );
        video.style.setProperty('transform-origin', 'center center', 'important');
        transformAdjusted = true;
      } else if (transformAdjusted) {
        video.style.removeProperty('transform');
        video.style.removeProperty('transform-origin');
        transformAdjusted = false;
      }
      lastTransformKey = `${prefix}${readInline()}`;
    }

    function applyPageMode(): void {
      if (!playerToolsEnabled) return;
      const watchLike = Boolean(player || video) && (window.location.pathname === '/watch' || window.location.pathname.startsWith('/shorts/'));
      const nextMode = `${settings.cinema && watchLike ? 'c' : ''}${settings.focus && watchLike ? 'f' : ''}`;
      if (nextMode === lastPageMode) return;
      lastPageMode = nextMode;
      root.classList.toggle('playstash-cinema', settings.cinema && watchLike);
      root.classList.toggle('playstash-focus', settings.focus && watchLike);
    }

    function ensurePageStyle(): void {
      if (document.getElementById(PAGE_STYLE_ID)) return;
      const style = document.createElement('style');
      style.id = PAGE_STYLE_ID;
      style.textContent = PAGE_STYLE;
      (document.head ?? document.documentElement).append(style);
    }

    function resetVideoFrame(): void {
      if (video) {
        if (boxAdjusted) {
          const width = Math.round(player?.clientWidth ?? 0);
          const height = Math.round(player?.clientHeight ?? 0);
          if (width > 0 && height > 0) {
            video.style.setProperty('width', `${width}px`, 'important');
            video.style.setProperty('height', `${height}px`, 'important');
          }
          video.style.setProperty('left', '0px', 'important');
          video.style.setProperty('top', '0px', 'important');
          video.style.removeProperty('object-fit');
        }
        if (transformAdjusted) {
          video.style.removeProperty('transform');
          video.style.removeProperty('transform-origin');
        }
      }
      boxAdjusted = false;
      transformAdjusted = false;
      lastTransformKey = '';
    }

    function setPlayerToolsEnabled(enabled: boolean): void {
      if (enabled === playerToolsEnabled) return;
      playerToolsEnabled = enabled;
      if (!enabled) {
        playerObserver?.disconnect();
        playerObserver = null;
        toolsButton?.remove();
        loopButton?.remove();
        toolsButton = null;
        loopButton = null;
        toolsMenuOpen = false;
        stopAbRaf();
        ab = { ...DEFAULT_AB_LOOP };
        if (overlay) {
          overlay.host.remove();
          overlay = null;
        }
        resetVideoFrame();
        if (video) {
          try {
            video.loop = false;
          } catch {
            // Ignore stale media elements.
          }
          try {
            video.playbackRate = 1;
          } catch {
            // Ignore stale media elements.
          }
        }
        speedIgnoreUntil = Date.now() + 300;
        resetQualityToAuto();
        lastPageMode = '';
        root.classList.remove('playstash-cinema', 'playstash-focus');
        document.getElementById(PAGE_STYLE_ID)?.remove();
        lastStateJson = '';
        lastTransformKey = '';
        return;
      }
      playerObserver?.disconnect();
      playerObserver = null;
      player = null;
      videoKey = null;
      lastTransformKey = '';
      ensurePageStyle();
      syncPlayer();
      broadcast(true);
    }

    function createToolsIcon(): SVGSVGElement {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', 'M4 7h8M16 7h4M4 12h2M10 12h10M4 17h12');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      svg.append(path);
      for (const [cx, cy] of [['14', '7'], ['8', '12'], ['18', '17']] as const) {
        const circle = document.createElementNS(SVG_NS, 'circle');
        circle.setAttribute('cx', cx);
        circle.setAttribute('cy', cy);
        circle.setAttribute('r', '2');
        circle.setAttribute('stroke', 'currentColor');
        circle.setAttribute('stroke-width', '2');
        svg.append(circle);
      }
      return svg;
    }

    function createLoopIcon(): SVGSVGElement {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z');
      path.setAttribute('fill', 'currentColor');
      svg.append(path);
      return svg;
    }

    function closeYouTubeSettings(): void {
      const settingsMenu = player?.querySelector<HTMLElement>('.ytp-settings-menu');
      if (!settingsMenu || getComputedStyle(settingsMenu).display === 'none') return;
      player?.querySelector<HTMLButtonElement>('.ytp-settings-button')?.click();
    }

    function createMenuButton(kind: 'tools' | 'loop'): HTMLButtonElement {
      const isLoop = kind === 'loop';
      const label = isLoop ? 'Playstash A-B loop' : 'Playstash player tools';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `ytp-button ${MENU_BUTTON_CLASS}${isLoop ? ' playstash-ytp-loop-button' : ''}`;
      button.setAttribute('aria-label', label);
      if (!isLoop) button.setAttribute('aria-haspopup', 'true');
      button.setAttribute('aria-expanded', String(isLoop ? Boolean(video) && ab.barVisible : toolsMenuOpen));
      button.title = label;
      button.append(isLoop ? createLoopIcon() : createToolsIcon());
      for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel'] as const) {
        button.addEventListener(type, (event) => event.stopPropagation());
      }
      button.addEventListener('click', (event) => {
        event.preventDefault();
        closeYouTubeSettings();
        if (isLoop) {
          if (!video) return;
          if (ab.barVisible) {
            applyAbPatch({ barVisible: false });
          } else {
            applyAbPatch({ a: 0, b: fullVideoLength(), barVisible: true, active: true });
          }
          button.setAttribute('aria-expanded', String(ab.barVisible));
          return;
        }
        sendPlayerMenuToggle();
      });
      return button;
    }

    function controlsAreHidden(): boolean {
      if (!player) return true;
      return player.classList.contains('ytp-autohide') || player.classList.contains('ytp-autohide-active');
    }

    function setButtonSurface(button: HTMLButtonElement, shorts: boolean): void {
      button.classList.toggle('ytp-button', !shorts);
      button.classList.toggle('playstash-shorts-button', shorts);
    }

    function ensureMenuButtons(): void {
      if (!playerToolsEnabled || !player) {
        toolsButton?.remove();
        loopButton?.remove();
        return;
      }
      const menuHost = document.querySelector('playstash-player-menu');
      const shortsRenderer = player.closest<HTMLElement>('ytd-reel-video-renderer');
      const shortsLeft = shortsRenderer?.querySelector<HTMLElement>('ytd-shorts-player-controls #left-controls') ?? null;
      const hostInPlace = shortsRenderer
        ? Boolean(menuHost && shortsRenderer.contains(menuHost))
        : Boolean(menuHost && player.contains(menuHost));
      if (!menuHost || !hostInPlace || menuHost.getAttribute('data-playstash-menu-ready') !== '1') {
        toolsButton?.remove();
        loopButton?.remove();
        return;
      }
      if (!toolsButton) toolsButton = createMenuButton('tools');
      if (!loopButton) loopButton = createMenuButton('loop');
      for (const stale of document.querySelectorAll(`.${MENU_BUTTON_CLASS}`)) {
        if (stale !== toolsButton && stale !== loopButton) stale.remove();
      }
      toolsButton.setAttribute('aria-expanded', String(toolsMenuOpen));
      loopButton.setAttribute('aria-expanded', String(Boolean(video) && ab.barVisible));

      if (shortsLeft) {
        setButtonSurface(loopButton, true);
        setButtonSurface(toolsButton, true);
        const controlsHidden = controlsAreHidden();
        loopButton.style.pointerEvents = controlsHidden ? 'none' : '';
        toolsButton.style.pointerEvents = controlsHidden ? 'none' : '';
        const pauseShape = shortsLeft.querySelector<HTMLElement>('#play-pause-button-shape');
        const beforePause = pauseShape && pauseShape.parentElement === shortsLeft ? pauseShape : shortsLeft.firstElementChild;
        if (loopButton.parentElement !== shortsLeft || loopButton.nextElementSibling !== beforePause) {
          shortsLeft.insertBefore(loopButton, beforePause);
        }
        const volume = shortsLeft.querySelector<HTMLElement>('volume-controls');
        const anchor = volume && volume.parentElement === shortsLeft ? volume : beforePause;
        if (toolsButton.parentElement !== shortsLeft || toolsButton.previousElementSibling !== anchor) {
          anchor?.after(toolsButton);
        }
        return;
      }

      const leftControls = player.querySelector<HTMLElement>('.ytp-left-controls');
      const rightControls =
        player.querySelector<HTMLElement>('.ytp-right-controls-left') ??
        player.querySelector<HTMLElement>('.ytp-right-controls');
      if (!leftControls && !rightControls) return;
      setButtonSurface(loopButton, false);
      setButtonSurface(toolsButton, false);
      loopButton.style.pointerEvents = '';
      toolsButton.style.pointerEvents = '';
      if (leftControls) {
        const playButton = leftControls.querySelector<HTMLElement>('.ytp-play-button');
        const beforePlay = playButton && playButton.parentElement === leftControls ? playButton : null;
        if (loopButton.parentElement !== leftControls || loopButton.nextElementSibling !== beforePlay) {
          leftControls.insertBefore(loopButton, beforePlay);
        }
      } else if (rightControls && loopButton.parentElement !== rightControls) {
        rightControls.append(loopButton);
      }
      if (rightControls) {
        const settings = rightControls.querySelector<HTMLElement>('.ytp-settings-button');
        const beforeSettings = settings && settings.parentElement === rightControls ? settings : null;
        if (
          toolsButton.parentElement !== rightControls ||
          (beforeSettings && toolsButton.nextElementSibling !== beforeSettings)
        ) {
          rightControls.insertBefore(toolsButton, beforeSettings);
        }
      }
    }

    function broadcast(force = false): void {
      if (!playerToolsEnabled) return;
      refreshQualityInfo();
      const state: PlayerState = {
        settings: { ...settings },
        ab: { ...ab },
        currentTime: video && Number.isFinite(video.currentTime) ? video.currentTime : 0,
        duration: video && Number.isFinite(video.duration) ? video.duration : 0,
        actualQuality,
        targetQuality,
        availableQualities: [...availableQualities],
        pip: Boolean(video && document.pictureInPictureElement === video),
        hasVideo: Boolean(video),
      };
      const json = JSON.stringify(state);
      if (!force && json === lastStateJson) return;
      lastStateJson = json;
      window.postMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'state', state } satisfies PlayerStateMessage, '*');
    }

    function fullVideoLength(): number {
      if (video && Number.isFinite(video.duration) && video.duration > 0) return Math.max(1, Math.round(video.duration));
      return 5;
    }

    function maxLoopSecond(): number {
      if (video && Number.isFinite(video.duration) && video.duration > 0) return Math.max(1, Math.round(video.duration));
      return 24 * 60 * 60;
    }

    function clampLoopSecond(value: number): number {
      if (!Number.isFinite(value)) return 0;
      return Math.max(0, Math.min(maxLoopSecond(), Math.round(value)));
    }

    function stopAbRaf(): void {
      if (abRaf !== null) {
        cancelAnimationFrame(abRaf);
        abRaf = null;
      }
    }

    function abTick(): void {
      abRaf = null;
      if (!playerToolsEnabled || !ab.active || !isValidAbLoop(ab.a, ab.b)) return;
      if (video && !isAdShowing(player)) {
        const ended = video.ended;
        if (ended || (!video.paused && video.currentTime >= ab.b)) {
          try {
            video.currentTime = ab.a;
            if (ended) void video.play().catch(() => undefined);
          } catch {
            // Ignore seek errors while the source changes.
          }
        }
      }
      if (ab.active) abRaf = window.requestAnimationFrame(abTick);
    }

    function ensureAbLoop(): void {
      if (playerToolsEnabled && ab.active && isValidAbLoop(ab.a, ab.b) && !isAdShowing(player)) {
        if (abRaf === null) abRaf = window.requestAnimationFrame(abTick);
      } else {
        stopAbRaf();
      }
    }

    function resetAb(): void {
      ab = { ...DEFAULT_AB_LOOP };
      stopAbRaf();
      updateOverlay();
    }

    function applyAbPatch(patch: Partial<AbLoopState>, emit = true): void {
      const wasHidden = !ab.barVisible;
      const next: AbLoopState = {
        ...ab,
        ...(typeof patch.a === 'number' ? { a: clampLoopSecond(patch.a) } : {}),
        ...(typeof patch.b === 'number' ? { b: clampLoopSecond(patch.b) } : {}),
        ...(typeof patch.active === 'boolean' ? { active: patch.active } : {}),
        ...(typeof patch.barVisible === 'boolean' ? { barVisible: patch.barVisible } : {}),
      };
      if (next.active && !isValidAbLoop(next.a, next.b)) next.active = false;
      if (typeof patch.active === 'boolean' && patch.active) next.barVisible = true;
      if (!next.barVisible) next.active = false;
      if (isAdShowing(player)) next.active = false;
      if (
        wasHidden &&
        next.barVisible &&
        typeof patch.a !== 'number' &&
        typeof patch.b !== 'number' &&
        !isValidAbLoop(next.a, next.b)
      ) {
        next.a = 0;
        next.b = fullVideoLength();
      }
      ab = next;
      ensureAbLoop();
      updateOverlay();
      if (emit) broadcast(true);
    }

    function markAb(edge: 'a' | 'b'): void {
      if (!video) return;
      const at = clampLoopSecond(video.currentTime);
      if (edge === 'a') applyAbPatch({ a: at, barVisible: true });
      else applyAbPatch({ b: at, barVisible: true });
    }

    function createNumberInput(field: keyof AbOverlay['inputs'], label: string, max?: number): HTMLInputElement {
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = max !== undefined ? String(max) : '999';
      input.step = '1';
      input.inputMode = 'numeric';
      input.className = 'ps-num';
      input.dataset.field = field;
      input.setAttribute('aria-label', label);
      input.addEventListener('input', handleOverlayInput);
      input.addEventListener('change', () => {
        applyOverlayInputs(true);
        renderOverlayFields(true);
      });
      input.addEventListener('blur', () => window.setTimeout(() => renderOverlayFields(true), 0));
      return input;
    }

    function buildOverlay(currentPlayer: YouTubePlayerElement): AbOverlay {
      const host = document.createElement('div');
      host.id = 'playstash-ab-host';
      host.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:60;display:none;';
      const shadow = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = OVERLAY_STYLE;
      shadow.append(style);

      const bar = document.createElement('div');
      const shortsRenderer = currentPlayer.closest<HTMLElement>('ytd-reel-video-renderer');
      bar.className = shortsRenderer ? 'ps-bar ps-shorts' : 'ps-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'A-B loop controls');

      const label = (text: string) => {
        const span = document.createElement('span');
        span.className = 'ps-label';
        span.textContent = text;
        return span;
      };
      const colon = () => {
        const span = document.createElement('span');
        span.className = 'ps-colon';
        span.textContent = ':';
        return span;
      };
      const gap = () => {
        const span = document.createElement('span');
        span.className = 'ps-gap';
        return span;
      };

      const inputs = {
        aMin: createNumberInput('aMin', 'Loop start minutes'),
        aSec: createNumberInput('aSec', 'Loop start seconds', 59),
        bMin: createNumberInput('bMin', 'Loop end minutes'),
        bSec: createNumberInput('bSec', 'Loop end seconds', 59),
      };

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'ps-toggle';
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-label', 'A-B loop');
      toggle.addEventListener('click', () => {
        if (!isValidAbLoop(ab.a, ab.b)) return;
        applyAbPatch({ active: !ab.active, barVisible: true });
      });

      bar.append(
        label('Start:'),
        inputs.aMin,
        colon(),
        inputs.aSec,
        gap(),
        label('End:'),
        inputs.bMin,
        colon(),
        inputs.bSec,
        toggle,
      );

      for (const type of ['click', 'dblclick', 'mousedown', 'pointerdown', 'keydown', 'keyup', 'keypress', 'wheel'] as const) {
        bar.addEventListener(type, (event) => event.stopPropagation());
      }

      shadow.append(bar);
      (shortsRenderer ?? currentPlayer).append(host);
      return { host, shadow, bar, inputs, toggle };
    }

    function renderOverlayFields(force = false): void {
      if (!overlay) return;
      const start = toMinutesSeconds(ab.a);
      const end = toMinutesSeconds(ab.b);
      const values: Record<keyof AbOverlay['inputs'], string> = {
        aMin: String(start.minutes),
        aSec: String(start.seconds),
        bMin: String(end.minutes),
        bSec: String(end.seconds),
      };
      const active = overlay.shadow.activeElement;
      (Object.keys(values) as Array<keyof AbOverlay['inputs']>).forEach((key) => {
        const input = overlay!.inputs[key];
        if (!force && active === input) return;
        if (input.value !== values[key]) input.value = values[key];
      });
      const valid = isValidAbLoop(ab.a, ab.b);
      const showInvalid = !valid && (ab.a > 0 || ab.b > 0);
      overlay.bar.classList.toggle('ps-invalid', showInvalid);
      overlay.inputs.aMin.classList.toggle('ps-invalid', showInvalid);
      overlay.inputs.aSec.classList.toggle('ps-invalid', showInvalid);
      overlay.inputs.bMin.classList.toggle('ps-invalid', showInvalid);
      overlay.inputs.bSec.classList.toggle('ps-invalid', showInvalid);
      overlay.toggle.classList.toggle('on', ab.active);
      overlay.toggle.setAttribute('aria-checked', String(ab.active));
      overlay.toggle.disabled = !valid;
    }

    function readNumber(input: HTMLInputElement): number {
      const value = Number.parseInt(input.value, 10);
      return Number.isFinite(value) ? value : 0;
    }

    function applyOverlayInputs(normalize: boolean): void {
      if (!overlay) return;
      const a = fromMinutesSeconds(readNumber(overlay.inputs.aMin), readNumber(overlay.inputs.aSec));
      const b = fromMinutesSeconds(readNumber(overlay.inputs.bMin), readNumber(overlay.inputs.bSec));
      applyAbPatch({ a, b, barVisible: true });
      if (normalize) renderOverlayFields(true);
    }

    function handleOverlayInput(): void {
      applyOverlayInputs(false);
    }

    function updateOverlay(): void {
      loopButton?.setAttribute('aria-expanded', String(Boolean(video) && ab.barVisible));
      if (!playerToolsEnabled || !video || !player || !ab.barVisible || controlsAreHidden()) {
        if (overlay) overlay.host.style.display = 'none';
        return;
      }
      if (!overlay) overlay = buildOverlay(player);
      const overlayContainer = player.closest<HTMLElement>('ytd-reel-video-renderer') ?? player;
      if (overlay.host.parentElement !== overlayContainer) overlayContainer.append(overlay.host);
      overlay.host.style.display = 'block';
      renderOverlayFields(false);
    }

    function scheduleTransformSync(): void {
      if (!playerToolsEnabled || transformTimer !== null) return;
      transformTimer = window.setTimeout(() => {
        transformTimer = null;
        applyTransform(true);
      }, 80);
    }

    function handleLoadedMetadata(): void {
      if (!playerToolsEnabled) return;
      syncPlayer();
      applySpeed(true);
      applyLoop();
      enforceQuality(true);
      applyTransform(true);
      scheduleTransformSync();
    }

    function handleRateChange(): void {
      if (!playerToolsEnabled || !video) return;
      if (Date.now() < speedIgnoreUntil) return;
      const rate = Math.round(video.playbackRate * 100) / 100;
      if (!Number.isFinite(rate) || Math.abs(rate - settings.speed) < 0.001) return;
      settings = sanitizePlayerSettings({ ...settings, speed: rate });
      saveSettings();
      broadcast(true);
    }

    function handleDurationChange(): void {
      if (!playerToolsEnabled || !video || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const duration = Math.max(1, Math.round(video.duration));
      if (ab.b > duration || ab.a > duration) {
        applyAbPatch({ a: Math.min(ab.a, duration), b: Math.min(ab.b, duration) });
      }
    }

    function handlePlaying(): void {
      if (!playerToolsEnabled) return;
      enforceQuality();
      applyLoop();
      scheduleTransformSync();
      updateOverlay();
    }

    function handlePipChange(): void {
      if (playerToolsEnabled) broadcast(true);
    }

    const videoListeners: Array<[string, EventListener]> = [
      ['loadedmetadata', handleLoadedMetadata],
      ['durationchange', handleDurationChange],
      ['playing', handlePlaying],
      ['ratechange', handleRateChange],
      ['enterpictureinpicture', handlePipChange],
      ['leavepictureinpicture', handlePipChange],
    ];

    function bindVideo(next: HTMLVideoElement | null): void {
      if (video) {
        for (const [event, listener] of videoListeners) video.removeEventListener(event, listener);
      }
      video = next;
      boxAdjusted = false;
      transformAdjusted = false;
      lastTransformKey = '';
      if (video) {
        for (const [event, listener] of videoListeners) video.addEventListener(event, listener);
      }
    }

    function syncPlayer(): void {
      if (!playerToolsEnabled) return;
      ensurePageStyle();
      const nextPlayer = getPlayer();
      if (nextPlayer !== player) {
        playerObserver?.disconnect();
        playerObserver = null;
        player = nextPlayer;
        if (player) {
          playerObserver = new MutationObserver(() => {
            updateOverlay();
            ensureMenuButtons();
            window.setTimeout(() => {
              if (!player) return;
              updateOverlay();
              ensureMenuButtons();
            }, 350);
          });
          playerObserver.observe(player, { attributes: true, attributeFilter: ['class'] });
        }
        lastTransformKey = '';
        speedIgnoreUntil = Date.now() + 1200;
      }
      const nextVideo = getVideo();
      if (nextVideo !== video) {
        bindVideo(nextVideo);
        speedIgnoreUntil = Date.now() + 1500;
      }
      ensureMenuButtons();
      if (!video) {
        updateOverlay();
        applyPageMode();
        broadcast();
        return;
      }
      const nextKey = getVideoKey(video);
      if (nextKey !== videoKey) {
        videoKey = nextKey;
        qualityRequest = null;
        resetAb();
        applySpeed(true);
        applyLoop();
        enforceQuality(true);
        applyTransform(true);
      }
      applyPageMode();
      applyLoop();
      enforceQuality();
      applyTransform();
      updateOverlay();
      ensureAbLoop();
      broadcast();
    }

    function scheduleSync(): void {
      if (syncTimer !== null) return;
      syncTimer = window.setTimeout(() => {
        syncTimer = null;
        syncPlayer();
      }, 80);
    }

    function updateSettings(patch: Partial<PlayerSettings>): void {
      const next = sanitizePlayerSettings({ ...settings, ...patch });
      const qualityChanged = next.quality !== settings.quality;
      const speedChanged = next.speed !== settings.speed;
      settings = next;
      saveSettings();
      if (speedChanged) applySpeed(true);
      if (qualityChanged) {
        qualityRequest = null;
        if (settings.quality === 'auto') resetQualityToAuto();
        else enforceQuality(true);
      }
      applyLoop();
      applyTransform();
      applyPageMode();
      updateOverlay();
      ensureAbLoop();
      broadcast(true);
    }

    function handleCommand(command: PlayerCommand): void {
      if (command.type === 'set-enabled') {
        if (typeof command.enabled === 'boolean') setPlayerToolsEnabled(command.enabled);
        return;
      }
      if (!playerToolsEnabled) return;
      switch (command.type) {
        case 'request-state':
          syncPlayer();
          broadcast(true);
          break;
        case 'set-settings':
          if (isRecord(command.patch)) {
            updateSettings(command.patch);
          }
          break;
        case 'set-ab':
          if (isRecord(command.patch)) applyAbPatch(command.patch);
          break;
        case 'mark-ab':
          if (command.edge === 'a' || command.edge === 'b') markAb(command.edge);
          break;
        case 'clear-ab':
          applyAbPatch({ ...DEFAULT_AB_LOOP });
          break;
        case 'toggle-pip':
          if (video && typeof video.requestPictureInPicture === 'function') {
            if (document.pictureInPictureElement === video) document.exitPictureInPicture?.().catch(() => undefined);
            else video.requestPictureInPicture().catch(() => undefined);
          }
          break;
      }
    }

    window.addEventListener('message', (event: MessageEvent) => {
      if (event.source !== window) return;
      if (isPlayerCommandMessage(event.data)) {
        handleCommand(event.data.command);
        return;
      }
      if (isPlayerMenuStateMessage(event.data)) {
        toolsMenuOpen = event.data.open;
        toolsButton?.setAttribute('aria-expanded', String(toolsMenuOpen));
      }
    });

    window.addEventListener('yt-navigate-finish', scheduleSync);
    window.addEventListener('yt-page-data-updated', scheduleSync);
    window.addEventListener('popstate', scheduleSync);
    window.addEventListener('resize', scheduleTransformSync);
    document.addEventListener('fullscreenchange', scheduleTransformSync);
    document.addEventListener('webkitfullscreenchange', scheduleTransformSync);

    window.setInterval(syncPlayer, 500);
    syncPlayer();
    window.setTimeout(syncPlayer, 600);
    window.setTimeout(syncPlayer, 1800);
  },
});
