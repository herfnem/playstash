import appCss from '../assets/app.css?inline';
import { startPlayerController } from '../lib/player-controller';
import { mountContentUi } from './content-ui';
import { mountLibraryUi } from './library-ui';

const css = appCss.replace(/:root/g, ':host');

function isLibraryRoute(): boolean {
  return window.location.pathname === '/playstash' || window.location.pathname.startsWith('/playstash/');
}

function whenBodyReady(callback: () => void): void {
  if (document.body) {
    callback();
    return;
  }
  document.addEventListener('DOMContentLoaded', callback, { once: true });
}

function whenDocumentElementReady(callback: () => void): void {
  if (document.documentElement) {
    callback();
    return;
  }
  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    callback();
  });
  observer.observe(document, { childList: true });
}

if (isLibraryRoute()) {
  whenBodyReady(() => mountLibraryUi(css));
} else {
  whenDocumentElementReady(startPlayerController);
  whenBodyReady(() => void mountContentUi(css));
}
