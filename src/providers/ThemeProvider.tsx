import { useLayoutEffect, useState, type ReactNode } from "react";
import { usePreferences } from "@/features/settings/usePreferences";
import { ThemeContext, type Theme } from "@/features/settings/useTheme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { query, save, signedIn, saving } = usePreferences();
  const [guest, setGuest] = useState(() => (localStorage.getItem("mora-theme") as Theme) || "light");
  const theme = signedIn ? (query.data?.theme?.toLowerCase() as Theme) || "system" : guest;

  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const classes = document.documentElement.classList;
      classes.remove("light", "dark");
      classes.add(theme === "system" ? (media.matches ? "dark" : "light") : theme);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  function setTheme(next: Theme) {
    if (signedIn) save({ theme: next === "system" ? "SYSTEM" : next === "dark" ? "DARK" : "LIGHT" });
    else {
      localStorage.setItem("mora-theme", next);
      setGuest(next);
    }
  }
  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        busy: signedIn && (saving || !query.data || !!localStorage.getItem("originalToken")),
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
