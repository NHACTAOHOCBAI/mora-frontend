import { planName } from '@/features/billing/pdf-limits';
import { Link } from "react-router-dom";
import { Switch } from "@base-ui/react/switch";
import { Button } from "@/components/ui/button";
import { useEntitlement } from "@/features/billing/hooks/useEntitlement";
import { cn } from "@/lib/utils";
import { Panel, Retry } from "./Panel";
import { useTheme } from "./useTheme";
import { usePreferences } from "./usePreferences";
import { date, groups } from "./account";

export function Notifications() {
  const { query, save, saving } = usePreferences();
  const data = query.data?.notifications;
  return (
    <Panel
      title="Thông báo trong ứng dụng"
      description="Tắt một nhóm để ngừng nhận thông báo mới từ nhóm đó."
    >
      {!data ? (
        query.isPending ? (
          "Đang tải…"
        ) : (
          <Retry retry={query.refetch} />
        )
      ) : (
        <>
          <div className="grid gap-1">
            {(Object.keys(groups) as (keyof typeof groups)[]).map((id) => (
              <label
                key={id}
                className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2"
              >
                {groups[id]}
                <Switch.Root
                  aria-label={groups[id]}
                  checked={data[id]}
                  disabled={saving}
                  onCheckedChange={(value) => save({ notifications: { [id]: value } })}
                  className="relative flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-muted-foreground/35 p-1 outline-offset-4 after:absolute after:-inset-y-3 after:inset-x-0 data-checked:bg-primary data-disabled:cursor-wait"
                >
                  <Switch.Thumb className="size-4 rounded-full bg-background shadow-sm transition-transform data-checked:translate-x-5" />
                </Switch.Root>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link className="underline underline-offset-4" to="/notifications">
              Xem thông báo
            </Link>
            <Button
              variant="outline"
              disabled={saving || Object.values(data).every(Boolean)}
              onClick={() => save("reset")}
            >
              Bật lại tất cả
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}

export function Appearance() {
  const { theme, setTheme, busy } = useTheme();
  const { query } = usePreferences();
  return (
    <Panel
      title="Chế độ màu"
      description="Chọn giao diện sáng, tối hoặc theo thiết lập của thiết bị."
    >
      {query.isError ? (
        <Retry retry={query.refetch} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              ["light", "Sáng"],
              ["dark", "Tối"],
              ["system", "Theo hệ thống"],
            ] as const
          ).map(([mode, name]) => (
            <button
              type="button"
              key={mode}
              aria-pressed={theme === mode}
              disabled={busy}
              onClick={() => setTheme(mode)}
              className={cn(
                "cursor-pointer rounded-xl border p-2 text-center font-medium transition-colors hover:bg-muted",
                theme === mode && "border-foreground ring-1 ring-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "mb-2 flex h-20 gap-2 rounded-lg border p-2 sm:h-24",
                  mode === "dark"
                    ? "bg-neutral-950"
                    : mode === "light"
                      ? "bg-white"
                      : "bg-linear-to-r from-white from-50% to-neutral-950 to-50%",
                )}
              >
                <span className="w-1/4 rounded bg-neutral-500/25" />
                <span className="flex-1 space-y-2 pt-2">
                  <span className="block h-2 w-2/3 rounded bg-neutral-500/70" />
                  <span className="block h-1 rounded bg-neutral-500/40" />
                  <span className="block h-1 rounded bg-neutral-500/40" />
                </span>
              </span>
              {name}
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Meter({ title, used, total }: { title: string; used: number; total: number }) {
  const percent = total ? Math.min(100, (used * 100) / total) : 0;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-between gap-1">
        <span className="font-medium">{title}</span>
        <span className="tabular-nums">
          {used.toLocaleString("vi-VN")} / {total.toLocaleString("vi-VN")}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuenow={Math.round(percent)}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full",
            percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: percent + "%" }}
        />
      </div>
      {percent >= 80 && (
        <p className="type-meta">{percent >= 100 ? "Đã đạt hạn mức." : "Đã sử dụng ít nhất 80% hạn mức."}</p>
      )}
    </div>
  );
}

export function Billing() {
  const { data, isPending, refetch } = useEntitlement();
  if (data?.unlimited) return (
    <Panel
      title="Quản trị viên"
      description="Tài khoản quản trị không giới hạn Space và lượt sử dụng AI."
    >
      Không giới hạn Space và lượt sử dụng AI.
    </Panel>
  );
  return (
    <Panel
      title={data?.planName ?? "Gói sử dụng"}
      description="Theo dõi chu kỳ, hạn mức và trạng thái gói sử dụng của bạn."
    >
      {!data ? (
        isPending ? (
          "Đang tải…"
        ) : (
          <Retry retry={refetch} />
        )
      ) : (
        <>
          <div>
            <p className="text-muted-foreground">
              Chu kỳ {date(data.periodStartedAt)} – {date(data.periodEndsAt)}
            </p>
            {data.pendingUpgrade && <p className="text-amber-700 dark:text-amber-300">Chờ duyệt nâng lên {planName[data.pendingUpgrade.requestedPlan]}.</p>}
            {data.scheduledPlan && <p>Chuyển sang {planName[data.scheduledPlan]} vào chu kỳ sau.</p>}
          </div>
          {data.downgradeBlocked && <p>Đã hủy lịch hạ gói vì số Space vượt giới hạn của gói mới.</p>}
          <Meter title="Token AI" used={data.tokensUsed} total={data.tokenLimit} />
          <p>{data.maxDocumentsPerSpace} PDF mỗi Space · {data.maxDocumentSizeBytes / 1048576} MB/tệp</p>
          <Meter title="Space sở hữu" used={data.ownedSpaces} total={data.maxOwnedSpaces} />
          <Button nativeButton={false} role="link" render={<Link to="/plans" />}>Quản lý gói</Button>
        </>
      )}
    </Panel>
  );
}
