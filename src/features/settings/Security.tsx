import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { authApi } from "@/features/auth/services/auth-api";
import type { UserResponse } from "@/features/auth/types";
import { Panel, Unsaved } from "./Panel";
import { account, date } from "./account";

const schema = z
  .object({
    oldPassword: z.string().min(1, "Nhập mật khẩu hiện tại."),
    newPassword: z
      .string()
      .min(6, "Cần ít nhất 6 ký tự.")
      .refine(
        (v) => !!v.trim() && new TextEncoder().encode(v).length <= 72,
        "Mật khẩu không được để trống hoặc vượt quá 72 byte.",
      ),
    confirm: z.string(),
  })
  .refine((v) => v.oldPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Hãy chọn mật khẩu khác mật khẩu hiện tại.",
  })
  .refine((v) => v.newPassword === v.confirm, {
    path: ["confirm"],
    message: "Mật khẩu xác nhận không khớp.",
  });

function Password({ label, field, error }: { label: string; field: UseFormRegisterReturn; error?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={field.name} className="font-medium">
        {label}
      </label>
      <div className="relative mt-2">
        <Input
          id={field.name}
          {...field}
          className="h-11 pr-12"
          aria-invalid={!!error}
          type={show ? "text" : "password"}
          autoComplete={field.name === "oldPassword" ? "current-password" : "new-password"}
        />
        <Button
          className="absolute top-0 right-0 size-11"
          type="button"
          variant="ghost"
          aria-label={(show ? "Ẩn " : "Hiện ") + label.toLowerCase()}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {error && (
        <p role="alert" className="type-meta mt-1 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Security({ user }: { user: UserResponse }) {
  const { logout } = useAuth();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const send = useMutation({ mutationFn: account.send, onSuccess: () => setSeconds(60) });
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isDirty, isValid },
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { oldPassword: "", newPassword: "", confirm: "" },
  });
  const change = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      reset();
      logout(undefined, true);
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    },
  });
  return (
    <>
      <Unsaved dirty={isDirty} />
      <Panel
        title="Bảo mật tài khoản"
        description="Quản lý phương thức đăng nhập, xác minh email và mật khẩu của bạn."
      >
        <div className="space-y-3">
          <h3 className="type-body font-semibold">Phương thức đăng nhập</h3>
          <p>{user.authProvider === "GOOGLE" ? "Google" : "Email và mật khẩu"}</p>
        </div>
        <div className="space-y-3 border-t pt-4">
          <h3 className="type-body font-semibold">Xác thực email</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0">{user.email}</span>
          <Badge variant="secondary">
            {user.emailVerifiedAt ? "Đã xác thực ngày " + date(user.emailVerifiedAt) : "Chưa xác thực"}
          </Badge>
        </div>
        {!user.emailVerifiedAt && (
          <>
            {send.isSuccess && (
              <p role="status">Đã gửi liên kết. Vui lòng kiểm tra hộp thư trong 30 phút tới.</p>
            )}
            {send.error && (
              <p role="alert" className="text-destructive">
                {send.error.message}
              </p>
            )}
            <Button variant="outline" disabled={send.isPending || !!seconds} onClick={() => send.mutate()}>
              {send.isPending
                ? "Đang gửi…"
                : seconds
                  ? "Gửi lại sau " + seconds + " giây"
                  : send.isSuccess
                    ? "Gửi lại liên kết"
                    : "Gửi email xác thực"}
            </Button>
          </>
        )}
        </div>
      {user.authProvider !== "GOOGLE" && <div className="space-y-4 border-t pt-4">
        <div className="space-y-1">
          <h3 className="type-body font-semibold">Đổi mật khẩu</h3>
          <p className="text-muted-foreground">Dùng ít nhất 6 ký tự. Sau khi đổi, bạn sẽ đăng xuất khỏi tất cả thiết bị.</p>
        </div>
        <form
          className="space-y-4"
          onSubmit={handleSubmit(({ oldPassword, newPassword }) =>
            change.mutate({ oldPassword, newPassword }),
          )}
        >
          <Password
            label="Mật khẩu hiện tại"
            field={register("oldPassword")}
            error={errors.oldPassword?.message}
          />
          <Password
            label="Mật khẩu mới"
            field={register("newPassword")}
            error={errors.newPassword?.message}
          />
          <Password
            label="Xác nhận mật khẩu mới"
            field={register("confirm")}
            error={errors.confirm?.message}
          />
          {change.error && (
            <p role="alert" className="text-destructive">
              {change.error.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  reset();
                  change.reset();
                }}
              >
                Hủy
              </Button>
            )}
            <Button type="submit" disabled={!isDirty || !isValid || change.isPending}>
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      </div>}
      </Panel>
    </>
  );
}
