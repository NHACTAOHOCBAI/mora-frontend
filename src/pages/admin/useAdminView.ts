import { useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';

export type AdminView = 'table' | 'grid';

export function useAdminView() {
  const mobile = useIsMobile();
  const [mobileView, setMobileView] = useState<AdminView>('grid');
  const [desktopView, setDesktopView] = useState<AdminView>('table');
  return mobile
    ? { view: mobileView, setView: setMobileView }
    : { view: desktopView, setView: setDesktopView };
}
