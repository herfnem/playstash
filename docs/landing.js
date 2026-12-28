(() => {
  const root = document.documentElement;
  const themeKey = 'playstash-site-theme';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const themeButtons = document.querySelectorAll('.theme-toggle');

  function applyTheme(dark) {
    root.classList.toggle('theme-dark', dark);
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#13110e' : '#f3eee4');
    themeButtons.forEach((button) => {
      const next = dark ? 'light' : 'dark';
      button.setAttribute('aria-label', `Switch to ${next} theme`);
      button.setAttribute('title', `Switch to ${next} theme`);
    });
  }

  function storedTheme() {
    try {
      const saved = localStorage.getItem(themeKey);
      return saved === 'dark' ? true : saved === 'light' ? false : null;
    } catch {
      return null;
    }
  }

  applyTheme(root.classList.contains('theme-dark'));

  themeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const dark = !root.classList.contains('theme-dark');
      applyTheme(dark);
      try {
        localStorage.setItem(themeKey, dark ? 'dark' : 'light');
      } catch {
        // Storage can be unavailable; the theme still applies for this visit.
      }
    });
  });

  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  colorScheme.addEventListener('change', (event) => {
    if (storedTheme() === null) applyTheme(event.matches);
  });

  const menuButton = document.querySelector('.menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const menuScrim = document.getElementById('menu-scrim');

  function setMenu(open) {
    if (!menuButton || !mobileMenu) return;
    mobileMenu.hidden = !open;
    if (menuScrim) menuScrim.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  if (menuButton && mobileMenu) {
    menuButton.addEventListener('click', () => setMenu(mobileMenu.hidden));
    menuScrim?.addEventListener('click', () => setMenu(false));
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileMenu.hidden) {
        setMenu(false);
        menuButton.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900 && !mobileMenu.hidden) setMenu(false);
    });
  }

  const copyStatus = document.getElementById('copy-status');
  document.querySelectorAll('.copy-btn').forEach((button) => {
    let timer;
    button.addEventListener('click', async () => {
      const value = button.getAttribute('data-copy') || '';
      const label = button.querySelector('.copy-label');
      try {
        await navigator.clipboard.writeText(value);
        button.classList.add('is-copied');
        if (label) label.textContent = 'Copied';
        if (copyStatus) copyStatus.textContent = `Copied ${value}`;
      } catch {
        if (label) label.textContent = 'Select & copy';
        if (copyStatus) copyStatus.textContent = `Copy failed. Select ${value} manually.`;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.classList.remove('is-copied');
        if (label) label.textContent = 'Copy';
      }, 1800);
    });
  });

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
