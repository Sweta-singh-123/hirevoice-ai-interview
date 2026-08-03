"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  getThemeLabel: () => string;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyTheme(theme: Theme) {
  const effectiveTheme: "light" | "dark" =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;

  const html = document.documentElement;
  if (effectiveTheme === "dark") {
    html.setAttribute("data-theme", "dark");
    html.classList.add("dark");
  } else {
    html.removeAttribute("data-theme");
    html.classList.remove("dark");
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = (localStorage.getItem("theme") as Theme) || "dark";
    setTheme(stored);
    applyTheme(stored);
  }, []);

  const toggleTheme = () => {
    const themes: Theme[] = ["light", "dark", "system"];
    const nextTheme = themes[(themes.indexOf(theme) + 1) % themes.length];
    setTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
    applyTheme(nextTheme);
  };

  const getThemeLabel = (): string => {
    if (theme === "system") {
      return "System";
    }
    return theme.charAt(0).toUpperCase() + theme.slice(1);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, getThemeLabel }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
