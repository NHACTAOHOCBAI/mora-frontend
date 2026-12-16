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
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 p-4 sm:p-6 md:p-8">
      <h1 className="type-page-title">Cài đặt tài khoản</h1>
      {localStorage.getItem("originalToken") ? (
        <p className="type-body">Hãy quay lại tài khoản gốc để quản lý cài đặt của bạn.</p>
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
          <div className="min-w-0 md:hidden">
            <Select value={tab} onValueChange={(id) => id && setParams(id === "profile" ? {} : { tab: id })}>
              <SelectTrigger className="min-h-11 w-full" aria-label="Mục cài đặt">
                <Icon aria-hidden="true" />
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
          <div className="min-w-0 space-y-8 rounded-xl border bg-card p-4 text-card-foreground sm:p-6 [&_button]:max-md:min-h-11">
            <Section key={user.id} user={user} />
          </div>
        </div>
      )}
    </div>
  );
}
