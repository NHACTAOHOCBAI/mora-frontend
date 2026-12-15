import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { authApi } from "@/features/auth/services/auth-api";
import { getSession } from "@/features/auth/session";
import type { UserResponse } from "@/features/auth/types";
import { toAlias } from "@/lib/utils";
import { account, date } from "./account";
import { Panel, Unsaved } from "./Panel";

const schema = z.object({
  fullName: z.string().trim().min(1, "Nhập họ và tên.").max(100, "Tối đa 100 ký tự."),
});

export function Profile({ user }: { user: UserResponse }) {
  const cache = useQueryClient();
  const session = getSession();
  const input = useRef<HTMLInputElement>(null);
  const [choice, setChoice] = useState<{ file: File; url: string } | "remove" | null>(null);
  useEffect(
    () => () => {
      if (choice && choice !== "remove") URL.revokeObjectURL(choice.url);
    },
    [choice],
  );
  const form = useForm({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { fullName: user.fullName },
  });
  const { isDirty, isValid, errors } = form.formState;
  const change = useMutation({
    mutationFn: (value: File | "remove" | { fullName: string }) =>
      value === "remove"
        ? account.removeAvatar()
        : value instanceof File
          ? authApi.uploadAvatar(value)
          : authApi.updateProfile(value),
    onSuccess: (data, value) => {
      if (session !== getSession()) return;
      cache.setQueryData(["currentUser", session.revision], data);
      for (const name of ["dashboard", "space-members", "notifications", "spaces", "library"])
        void cache.invalidateQueries({ queryKey: [name] });
      if (typeof value === "object" && "fullName" in value) form.reset({ fullName: data.fullName });
      setChoice(null);
      toast.success("Đã cập nhật hồ sơ");
    },
    onError: (error) => toast.error(error.message),
  });
  const pick = () => input.current?.click();
  const remove = choice === "remove";
  return (
    <Panel title="Hồ sơ" description="Tên và ảnh đại diện hiển thị với các thành viên trong Space.">
      <Unsaved dirty={isDirty || !!choice} />
      <div className="flex items-center gap-4">
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xl font-semibold">
          {user.avatarUrl ? (
            <img className="size-full object-cover" alt="Ảnh đại diện" src={user.avatarUrl} />
          ) : (
            toAlias(user.fullName)
          )}
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={change.isPending} variant="outline" onClick={pick}>
              <Camera />
              Đổi ảnh
            </Button>
            {user.avatarUrl && (
              <Button disabled={change.isPending} variant="ghost" onClick={() => setChoice("remove")}>
                Gỡ ảnh
              </Button>
            )}
          </div>
          <p className="type-meta mt-2 text-muted-foreground">JPG, PNG hoặc WebP · Tối đa 5 MB</p>
        </div>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 5242880 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
              return toast.error("Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.");
            setChoice({ file, url: URL.createObjectURL(file) });
          }}
        />
      </div>
      <Dialog
        open={!!choice}
        onOpenChange={(open) => {
          if (!open && !change.isPending) setChoice(null);
        }}
      >
        <DialogContent>
          <DialogTitle>{remove ? "Gỡ ảnh đại diện?" : "Ảnh đại diện mới"}</DialogTitle>
          <DialogDescription>
            {remove
              ? "Mora sẽ hiển thị chữ cái đầu trong tên của bạn."
              : "Ảnh được cắt vuông từ giữa và lưu trên R2. Bất kỳ ai có đường dẫn công khai đều có thể xem ảnh."}
          </DialogDescription>
          {choice && choice !== "remove" && (
            <img
              alt="Xem trước"
              className="mx-auto size-40 rounded-full object-cover"
              src={choice.url}
              onError={() => {
                setChoice(null);
                toast.error("Không đọc được ảnh này.");
              }}
            />
          )}
          <DialogFooter>
            <Button disabled={change.isPending} variant="ghost" onClick={() => setChoice(null)}>
              Hủy
            </Button>
            {!remove && (
              <Button disabled={change.isPending} variant="outline" onClick={pick}>
                Chọn lại
              </Button>
            )}
            <Button
              disabled={change.isPending}
              onClick={() => choice && change.mutate(choice === "remove" ? choice : choice.file)}
            >
              {change.isPending ? "Đang lưu…" : remove ? "Gỡ ảnh" : "Lưu ảnh"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <form className="space-y-5" onSubmit={form.handleSubmit((data) => change.mutate(data))}>
        <label className="grid gap-2 font-medium">
          Họ và tên
          <Input
            autoComplete="name"
            className="h-11 font-normal"
            readOnly={change.isPending}
            aria-invalid={!!errors.fullName}
            {...form.register("fullName")}
          />
          {errors.fullName && (
            <span role="alert" className="text-destructive">
              {errors.fullName.message}
            </span>
          )}
        </label>
        {isDirty && (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={change.isPending || !isValid}>Lưu thay đổi</Button>
            <Button type="button" variant="ghost" disabled={change.isPending} onClick={() => form.reset()}>Hủy</Button>
          </div>
        )}
      </form>
      <dl className="space-y-3">
        <div className="grid gap-1 sm:grid-cols-[8rem_1fr] sm:items-baseline">
          <dt className="text-muted-foreground">Email</dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="break-all">{user.email}</span>
            {user.emailVerifiedAt ? (
              <span className="type-meta inline-flex items-center gap-1 text-muted-foreground"><Check className="size-4" aria-hidden/>Đã xác thực</span>
            ) : (
              <Link to="/profile?tab=security" className="type-meta underline underline-offset-4">Xác thực email</Link>
            )}
          </dd>
        </div>
        <div className="grid gap-1 sm:grid-cols-[8rem_1fr]">
          <dt className="text-muted-foreground">Ngày tham gia</dt>
          <dd>{date(user.createdAt)}</dd>
        </div>
      </dl>
    </Panel>
  );
}
