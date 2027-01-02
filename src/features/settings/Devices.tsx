import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { formatDateTime } from "@/lib/date-time";
import { Panel, Retry } from "./Panel";
import { account, type Device } from "./account";

const time = (value: string) => formatDateTime(value);
export function Devices() {
  const { logout, user } = useAuth();
  const list = useQuery({
    queryKey: ["devices", user?.id],
    queryFn: account.devices,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const [target, setTarget] = useState<Device | "all" | null>(null);
  const all = target === "all";
  const revoke = useMutation({
    mutationFn: (password: string) =>
      target && target !== "all" ? account.revoke(target.id) : account.revokeAll(password),
    onSuccess: () => {
      setTarget(null);
      if (all) logout(undefined, true);
      else void list.refetch();
      toast.success(all ? "Đã đăng xuất tất cả thiết bị." : "Đã đăng xuất thiết bị.");
    },
  });
  return (
    <Panel
      title="Thiết bị đăng nhập"
      description="Xem các thiết bị đang đăng nhập và kết thúc những phiên bạn không còn sử dụng."
    >
      {list.isPending ? (
        "Đang tải…"
      ) : !list.data ? (
        <Retry retry={list.refetch} />
      ) : (
        <ul className="space-y-5">
          {[...list.data]
            .sort((a, b) => Number(b.current) - Number(a.current))
            .map((item) => (
              <li className="flex flex-wrap items-center justify-between gap-3" key={item.id}>
                <div className="space-y-1">
                  <p className="font-medium">
                    {item.impersonation ? "Hỗ trợ quản trị · " : ""}
                    {item.device}
                  </p>
                  <p className="type-meta text-muted-foreground">
                    Đăng nhập {time(item.createdAt)} · Hết hạn {time(item.expiresAt)}
                  </p>
                  <p className="type-meta text-muted-foreground">
                    Hoạt động gần nhất {time(item.lastActiveAt)}
                  </p>
                </div>
                {item.current ? (
                  <span className="type-meta rounded-full bg-muted px-3 py-1">Thiết bị này</span>
                ) : (
                  <Button variant="outline" onClick={() => setTarget(item)}>
                    Đăng xuất
                  </Button>
                )}
              </li>
            ))}
        </ul>
      )}
      {user?.authProvider !== "GOOGLE" && <Button variant="outline" className="text-destructive" onClick={() => setTarget("all")}>
        Đăng xuất tất cả thiết bị
      </Button>}
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !revoke.isPending) {
            setTarget(null);
            revoke.reset();
          }
        }}
      >
        <DialogContent>
          <DialogTitle>{all ? "Đăng xuất tất cả thiết bị?" : "Đăng xuất thiết bị?"}</DialogTitle>
          <DialogDescription>
            {all ? "Thao tác này bao gồm cả thiết bị hiện tại." : target?.device}
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              revoke.mutate(String(new FormData(event.currentTarget).get("password") ?? ""));
            }}
          >
            {all && (
              <label className="grid gap-2">
                Mật khẩu hiện tại
                <Input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="h-11"
                />
              </label>
            )}
            {revoke.error && (
              <p role="alert" className="text-destructive">
                {revoke.error.message}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={revoke.isPending}
                onClick={() => {
                  setTarget(null);
                  revoke.reset();
                }}
              >
                Hủy
              </Button>
              <Button type="submit" variant="destructive" disabled={revoke.isPending}>
                Đăng xuất
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
