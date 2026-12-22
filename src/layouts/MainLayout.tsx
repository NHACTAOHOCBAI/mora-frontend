import { useEffect, useRef } from "react";
import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { AppHeader } from '@/components/shared/AppHeader';
import { SiteFooter } from '@/components/shared/SiteFooter';

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();
  const isWorkspace = /^\/space\/[^/]+(?:\/settings|\/notes(?:\/[^/]+)?)?\/?$/i.test(pathname);
  const layoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layout = layoutRef.current;
    const viewport = window.visualViewport;
    if (!isWorkspace || !layout || !viewport) return;

    // Mobile Safari keeps the layout viewport when the keyboard opens.
    const syncHeight = () => {
      if (viewport.scale === 1) {
        layout.style.setProperty("--workspace-height", `${viewport.height}px`);
      } else {
        layout.style.removeProperty("--workspace-height");
      }
    };
    syncHeight();
    viewport.addEventListener("resize", syncHeight);
    return () => {
      viewport.removeEventListener("resize", syncHeight);
      layout.style.removeProperty("--workspace-height");
    };
  }, [isWorkspace]);

  const showFooter = pathname === '/app' || pathname === '/profile' || pathname === '/plans' || pathname === '/notifications' || pathname === '/library';
  return (
    <div ref={layoutRef} className={`flex flex-col bg-background text-foreground transition-colors duration-200 ${isWorkspace ? "h-[var(--workspace-height,100dvh)] overflow-hidden" : "min-h-dvh"}`}>
      <AppHeader homeHref="/app" notifications={<NotificationBell />} />

      {/* Main Content Area */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
      {showFooter && <SiteFooter />}
    </div>
  );
};
