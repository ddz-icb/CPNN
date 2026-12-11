import log from "../adapters/logging/logger.js";

const THEME_STORAGE_KEY = "theme";

export function loadTheme(defaultTheme) {
  const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  if (storedTheme) return JSON.parse(storedTheme);

  storeTheme(defaultTheme);
  return defaultTheme;
}

export function storeTheme(theme) {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (storedTheme && JSON.parse(storedTheme).name === theme.name) return;
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch (error) {
    log.error("Error parsing stored theme:", error);
  }
}
