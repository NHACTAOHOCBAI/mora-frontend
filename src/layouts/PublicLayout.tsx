import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppHeader } from "@/components/shared/AppHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authPath } from "@/features/auth/utils/auth-redirect";
import { SiteFooter } from "@/components/shared/SiteFooter";
import { getErrorMessage } from "@/lib/api-error";
import { ShieldCheck } from "lucide-react";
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
  const actions = isLanding && !user ? (
    <>
      <Button size="sm" variant="ghost" render={<Link to="/login?redirect=%2Fapp" />}>Đăng nhập</Button>
      {localAdmin ? (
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
          render={<Link to={authPath("/login", "/admin")} aria-label="Đăng nhập với tư cách admin" />}
        >
          <ShieldCheck aria-hidden="true" />
          Admin
        </Button>
      )}
      <Button size="sm" render={<Link to="/register?redirect=%2Fapp" />}>Đăng ký miễn phí</Button>
    </>
  ) : undefined;
  const navigation = isLanding ? <nav aria-label="Điều hướng giới thiệu" className="flex h-full items-center gap-4 overflow-x-auto text-sm text-muted-foreground sm:gap-6"><a href="#features" className="whitespace-nowrap hover:text-foreground">Tính năng</a><a href="#use-cases" className="whitespace-nowrap hover:text-foreground">Tình huống học</a><a href="#how-it-works" className="whitespace-nowrap hover:text-foreground">Cách hoạt động</a><a href="#faq" className="whitespace-nowrap hover:text-foreground">Câu hỏi</a></nav> : undefined;
  return (
  <div className="flex min-h-screen flex-col bg-background text-foreground transition-colors duration-200">
    <AppHeader navigation={navigation} actions={actions} />
    <main className="relative flex flex-1 flex-col"><Outlet /></main>
    <SiteFooter />
  </div>
  );
};
