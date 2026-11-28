import { createContext, useContext, useEffect, type ReactNode } from "react";

type ThemeMode = "light" | "dark" | "auto";
type ResolvedTheme = "light" | "dark";

type ThemeContextType = {
  theme: ResolvedTheme; // Resolved theme actually active ("light" or "dark")
  themeMode: ThemeMode; // The configured preference ("light", "dark", or "auto")
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// El sistema usa siempre el modo claro (se quitó el modo oscuro). Se conserva la misma API para
// los componentes de la plantilla que leen el tema.
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    localStorage.removeItem("theme-mode");
    localStorage.removeItem("theme");
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-color-scheme", "light");
  }, []);

  const value: ThemeContextType = { theme: "light", themeMode: "light", setThemeMode: () => {}, toggleTheme: () => {} };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
