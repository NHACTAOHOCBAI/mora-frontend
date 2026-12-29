import type { ReactElement } from "react";
import { useIsDesktop } from "@/hooks/use-mobile";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppHeader } from "@/components/shared/AppHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authPath } from "@/features/auth/utils/auth-redirect";
import { SiteFooter } from "@/components/shared/SiteFooter";
import { getErrorMessage } from "@/lib/api-error";
import { Menu, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const localAdmin = import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) &&
  import.meta.env.VITE_LOCAL_ADMIN_EMAIL &&
  import.meta.env.VITE_LOCAL_ADMIN_PASSWORD
  ? {
      email: import.meta.env.VITE_LOCAL_ADMIN_EMAIL,
      password: import.meta.env.VITE_LOCAL_ADMIN_PASSWORD,
    }
  : undefined;

export const PublicLayout = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, token, login, isLoggingIn } = useAuth();
  const isDesktop = useIsDesktop();
  const isLanding = pathname === "/";
  const loginAsLocalAdmin = async () => {
    if (!localAdmin) return;
    try {
      await login(localAdmin);
      navigate("/admin");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };
  const renderActions = (mobile = false) => {
    const button = (element: ReactElement<{ nativeButton?: boolean }>) =>
      mobile ? <SheetClose nativeButton={element.props.nativeButton} render={element} /> : element;
    return isLanding && !user ? (
      <>
        {button(<Button size="sm" variant="ghost" nativeButton={false} role="link" render={<Link to="/login?redirect=%2Fapp" />}>Đăng nhập</Button>)}
        {button(localAdmin ? (
          <Button
            size="sm"
            variant="outline"
            aria-label="Đăng nhập với tư cách admin"
            disabled={Boolean(token) || isLoggingIn}
            onClick={() => { void loginAsLocalAdmin(); }}
          >
            <ShieldCheck aria-hidden="true" />
            {isLoggingIn ? "Đang đăng nhập…" : "Admin"}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            role="link"
            render={<Link to={authPath("/login", "/admin")} aria-label="Đăng nhập với tư cách admin" />}
          >
            <ShieldCheck aria-hidden="true" />
            Admin
          </Button>
        ))}
        {!mobile && <Button size="sm" nativeButton={false} role="link" render={<Link to="/register?redirect=%2Fapp" />}>Đăng ký miễn phí</Button>}
      </>
    ) : undefined;
  };

  const sections = [
    ["features", "Tính năng"],
    ["use-cases", "Tình huống học"],
    ["how-it-works", "Cách hoạt động"],
    ["faq", "Câu hỏi"],
  ];
  const navigation = isLanding && (
    <nav aria-label="Điều hướng giới thiệu" className="flex items-center gap-6 text-sm text-muted-foreground">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`} className="whitespace-nowrap hover:text-foreground">{label}</a>)}
    </nav>
  );
  const mobileActions = isLanding && !isDesktop && (
    <>
      {!user && <Button size="sm" nativeButton={false} role="link" render={<Link to="/register?redirect=%2Fapp" />}>Đăng ký<span className="hidden sm:inline">miễn phí</span></Button>}
      <Sheet>
        <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Mở menu giới thiệu" />}>
          <Menu aria-hidden="true" />
        </SheetTrigger>
        <SheetContent className="overflow-y-auto p-4">
          <SheetTitle className="pr-8">Khám phá Mora</SheetTitle>
          <nav aria-label="Điều hướng giới thiệu" className="grid gap-1">
            {sections.map(([id, label]) => (
              <SheetClose key={id} nativeButton={false} role="link" render={<a href={`#${id}`} className="rounded-lg px-3 py-3 hover:bg-muted" />}>
                {label}
              </SheetClose>
            ))}
          </nav>
          {!user && <div className="grid gap-2 border-t pt-4">{renderActions(true)}</div>}
        </SheetContent>
      </Sheet>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground transition-colors duration-200">
      <AppHeader navigation={navigation} actions={renderActions()} mobileActions={mobileActions} />
      <main className="relative flex min-w-0 flex-1 flex-col"><Outlet /></main>
      <SiteFooter />
    </div>
  );
};
