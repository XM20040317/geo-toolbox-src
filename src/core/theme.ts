let system: MediaQueryList | undefined;

function setColorScheme(dark: boolean) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}

function systemChanged(event: MediaQueryListEvent) {
  setColorScheme(event.matches);
}

export function applyTheme(theme: string) {
  system ??= window.matchMedia('(prefers-color-scheme: dark)');
  system.removeEventListener('change', systemChanged);
  if (theme === 'system') system.addEventListener('change', systemChanged);
  setColorScheme(theme === 'dark' || (theme === 'system' && system.matches));
}
