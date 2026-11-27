import { createContext, useContext, useEffect, useState } from "react";

const KEY = "tekorva_theme";
export const ThemeContext = createContext({ theme: "dark", toggle: () => {} });

function initialTheme() {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch (e) {
    return "dark";
  }
}

// Public-site theme (dark = original look, light = blue/white). The class is
// also put on <html> so body, scrollbars and portals follow; removed on unmount
// so the back-office keeps its own dark look.
export function useThemeState() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("theme-light", theme === "light");
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch (e) {
      /* ignore */
    }
    return () => {
      root.classList.remove("theme-light");
      root.style.colorScheme = "";
    };
  }, [theme]);
  return { theme, toggle: () => setTheme((t) => (t === "light" ? "dark" : "light")) };
}

export const useTheme = () => useContext(ThemeContext);
