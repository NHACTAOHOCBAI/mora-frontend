import { Bell, MonitorSmartphone, Palette, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Profile } from "@/features/settings/Profile";
import { Security } from "@/features/settings/Security";
import { Devices } from "@/features/settings/Devices";
import { Appearance, Billing, Notifications } from "@/features/settings/Preferences";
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
  const [params, setParams] = useSearchParams();
  const [tab, label, Icon, Section] = tabs.find(([id]) => id === params.get("tab")) ?? tabs[0];
  if (!user) return null;
  return (
    <main className="mx-auto w-full max-w-6xl p-4 sm:p-6 md:p-8">
      <h1 className="type-page-title mb-6">Cài đặt tài khoản</h1>
      {localStorage.getItem("originalToken") ? (
        <p className="type-body">Hãy quay lại tài khoản gốc để quản lý cài đặt của bạn.</p>
      ) : (
        <div className="grid rounded-2xl border bg-card md:grid-cols-[200px_minmax(0,1fr)]">
          <nav className="hidden space-y-1 p-3 md:block md:border-r" aria-label="Cài đặt tài khoản">
            {tabs.map(([id, name, ItemIcon]) => (
              <Link
                key={id}
                aria-current={tab === id ? "page" : undefined}
                to={id === "profile" ? "/profile" : "/profile?tab=" + id}
                className={cn(
                  "relative flex h-11 items-center gap-2 rounded-lg text-sm px-3 transition-colors hover:bg-muted",
                  tab === id ? "bg-muted font-semibold before:absolute before:-left-3 before:h-6 before:w-0.5 before:rounded-full before:bg-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <ItemIcon className="size-4" />
                {name}
              </Link>
            ))}
          </nav>
          <div className="px-4 pt-4 md:hidden">
            <Select value={tab} onValueChange={(id) => id && setParams(id === "profile" ? {} : { tab: id })}>
              <SelectTrigger className="min-h-11 w-full" aria-label="Mục cài đặt">
                <Icon />
                <SelectValue className="flex-1">{label}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {tabs.map(([id, name]) => (
                  <SelectItem className="min-h-11" key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-8 p-4 sm:p-6 lg:p-8 [&_button]:max-md:min-h-11">
            <Section key={user.id} user={user} />
          </div>
        </div>
      )}
    </main>
  );
}
