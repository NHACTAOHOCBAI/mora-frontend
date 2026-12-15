import { createContext, useContext } from "react";
export type Theme = "light" | "dark" | "system";
export const ThemeContext = createContext<{ theme: Theme; setTheme: (theme: Theme) => void; busy: boolean }>({
  theme: "system",
  setTheme: () => {},
  busy: false,
});
export const useTheme = () => useContext(ThemeContext);
