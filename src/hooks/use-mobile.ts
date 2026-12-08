import * as React from "react"

const mobileQuery = "(width < 48rem)"
// Tailwind's lg breakpoint. Keep workspace and landing dialogs in sync with CSS.
const desktopQuery = "(min-width: 64rem)"

function subscribeToMedia(query: string, onChange: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

const subscribeToMobile = (onChange: () => void) => subscribeToMedia(mobileQuery, onChange)
const subscribeToDesktop = (onChange: () => void) => subscribeToMedia(desktopQuery, onChange)

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribeToMobile,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  )
}

export function useIsDesktop() {
  return React.useSyncExternalStore(
    subscribeToDesktop,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  )
}

export function useResponsiveSidebar() {
  const isDesktop = useIsDesktop()
  const [desktopCollapsed, setDesktopCollapsed] = React.useState(false)
  const [mobileCollapsed, setMobileCollapsed] = React.useState(true)

  React.useEffect(
    () => subscribeToDesktop(() => setMobileCollapsed(true)),
    [],
  )

  return {
    isSidebarCollapsed: isDesktop ? desktopCollapsed : mobileCollapsed,
    setIsSidebarCollapsed: isDesktop ? setDesktopCollapsed : setMobileCollapsed,
  }
}
