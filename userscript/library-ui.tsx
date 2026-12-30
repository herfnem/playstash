import { createRoot } from 'react-dom/client';
import LibraryApp from '../entrypoints/library/app';
import { initTheme } from '../lib/theme';

export function mountLibraryUi(css: string): void {
  if (document.getElementById('playstash-userscript-library-host')) return;

  document.title = 'Playstash — Library';
  initTheme();

  const pageStyle = document.createElement('style');
  pageStyle.textContent = 'html,body{overflow:hidden!important;} ytd-app{display:none!important;}';
  document.head?.append(pageStyle);

  const host = document.createElement('div');
  host.id = 'playstash-userscript-library-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:block;overflow:auto;';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const container = document.createElement('div');
  container.style.minHeight = '100vh';
  container.classList.toggle('theme-dark', document.documentElement.classList.contains('theme-dark'));
  shadow.append(style, container);
  document.body.append(host);

  const observer = new MutationObserver(() => {
    container.classList.toggle('theme-dark', document.documentElement.classList.contains('theme-dark'));
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  createRoot(container).render(<LibraryApp />);
}
