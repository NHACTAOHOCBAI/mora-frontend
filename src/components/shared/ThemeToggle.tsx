import { Sun, Moon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/features/settings/useTheme"

export function ThemeToggle() {
  const { busy, setTheme } = useTheme()

  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={busy}
      onClick={() => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark")}
      title="Chuyển đổi giao diện"
      className="cursor-pointer"
    >
      <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Chuyển đổi giao diện</span>
    </Button>
  )
}
