import { useEffect, useRef } from "react";
import { Bell, ChevronLeft, ChevronRight, MonitorSmartphone, Palette, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Profile } from "@/features/settings/Profile";
import { Security } from "@/features/settings/Security";
import { Devices } from "@/features/settings/Devices";
import { Appearance, Billing, Notifications } from "@/features/settings/Preferences";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const tabs = [
  ["profile", "Hồ sơ", UserRound, Profile],
  ["security", "Bảo mật", ShieldCheck, Security],
  ["sessions", "Thiết bị", MonitorSmartphone, Devices],
  ["notifications", "Thông báo", Bell, Notifications],
  ["appearance", "Giao diện", Palette, Appearance],
  ["billing", "Gói sử dụng", Sparkles, Billing],
] as const;

export function ProfilePage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const selected = tabs.find(([id]) => id === params.get("tab"));
  const [tab, label, , Section] = selected ?? tabs[0];
  const restricted = Boolean(localStorage.getItem("originalToken"));
  const showDirectory = mobile && !selected;
  const showBack = mobile && !!selected && !restricted;
  const heading = useRef<HTMLHeadingElement>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!mobile || userId == null) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [mobile, selected, userId]);

  if (!user) return null;
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 p-4 sm:p-6 md:p-8">
      <div>
        {showBack && (
          <Button
            variant="ghost"
            className="mb-2 -ml-2 min-h-11 px-2 text-muted-foreground"
            onClick={() => state?.fromSettingsDirectory ? navigate(-1) : navigate("/profile", { replace: true })}
          >
            <ChevronLeft aria-hidden="true" />
            Cài đặt tài khoản
          </Button>
        )}
        <h1 ref={heading} tabIndex={-1} className="type-page-title">
          {showBack ? label : "Cài đặt tài khoản"}
        </h1>
        {!showBack && !restricted && (
          <p className="type-body-relaxed mt-2 text-muted-foreground">
            Quản lý hồ sơ, bảo mật và tùy chọn tài khoản của bạn.
          </p>
        )}
      </div>
      {restricted ? (
        <p className="type-body">Hãy quay lại tài khoản gốc để quản lý cài đặt của bạn.</p>
      ) : showDirectory ? (
        <nav className="divide-y rounded-xl border bg-card text-card-foreground" aria-label="Các mục cài đặt">
          {tabs.map(([id, name, Icon]) => (
            <Link
              key={id}
              to={`/profile?tab=${id}`}
              state={{ fromSettingsDirectory: true }}
              className="relative flex min-h-14 items-center gap-3 px-4 py-2 text-sm font-medium transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-muted/70 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {name}
              <ChevronRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      ) : (
        <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:items-start md:gap-6">
          <nav className="hidden space-y-1 md:block" aria-label="Cài đặt tài khoản">
            {tabs.map(([id, name, ItemIcon]) => (
              <Link
                key={id}
                aria-current={tab === id ? "page" : undefined}
                to={id === "profile" ? "/profile" : "/profile?tab=" + id}
                className={cn(
                  "relative flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  tab === id ? "bg-muted text-foreground before:absolute before:inset-y-2 before:-left-3 before:w-0.5 before:rounded-full before:bg-primary" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <ItemIcon className="size-4" aria-hidden="true" />
                {name}
              </Link>
            ))}
          </nav>
          <div className="min-w-0 space-y-8 rounded-xl border bg-card p-4 text-card-foreground sm:p-6 [&_button]:max-md:min-h-11">
            <Section key={user.id} user={user} />
          </div>
        </div>
      )}
    </div>
  );
}
