import { useAuthRedirect } from "@/features/auth/hooks/useAuthRedirect";
import { setSessionToken } from "@/features/auth/session";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NewPasswordInput } from "@/features/auth/components/NewPasswordInput";
import { AuthPageCard } from "@/features/auth/components/AuthPageCard";
import { resetPasswordSchema } from "@/features/auth/password-recovery-schema";
import { useResetPassword } from "@/features/auth/hooks/usePasswordRecovery";
import { AppApiError, getErrorMessage } from "@/lib/api-error";

export const ResetPasswordPage = () => {
  const { authHref } = useAuthRedirect();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const mutation = useResetPassword();
  const queryClient = useQueryClient();
  const [success, setSuccess] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  // Do not send a recovery token to other origins in the Referer header.
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "referrer"; meta.content = "no-referrer";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  const submit = async (data: z.infer<typeof resetPasswordSchema>) => {
    form.clearErrors("root");
    try {
      await mutation.mutateAsync({ token, newPassword: data.newPassword });
      setSessionToken(null); localStorage.removeItem("originalToken");
      queryClient.clear();
      form.reset();
      setSuccess(true);
    } catch (error) {
      if (error instanceof AppApiError && error.code === 1040) setInvalid(true);
      else form.setError("root", { message: getErrorMessage(error) });
    }
  };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || invalid) {
    return <AuthPageCard title="Liên kết không còn hiệu lực"
      description="Liên kết khôi phục không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.">
      <Button className="mt-2 w-full cursor-pointer rounded-xl py-5 font-medium" nativeButton={false} role="link" render={<Link to={authHref("/forgot-password")} />}>Yêu cầu liên kết mới</Button>
      <Link to={authHref("/login")} className="mt-6 self-center rounded text-sm font-semibold text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring">Quay về đăng nhập</Link>
    </AuthPageCard>;
  }
  if (success) {
    return <AuthPageCard title="Đã đặt lại mật khẩu" description="Bạn có thể đăng nhập Mora bằng mật khẩu mới. Các phiên đăng nhập cũ đã bị vô hiệu hóa.">
      <Button className="mt-2 w-full cursor-pointer rounded-xl py-5 font-medium" nativeButton={false} role="link" render={<Link to={authHref("/login")} />}>Đăng nhập</Button>
    </AuthPageCard>;
  }
  return (
    <AuthPageCard title="Đặt lại mật khẩu" description="Chọn mật khẩu mới cho tài khoản Mora của bạn.">
      <form onSubmit={form.handleSubmit(submit)} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="new-password" className="type-form-label text-muted-foreground">Mật khẩu mới</label>
          <NewPasswordInput id="new-password" disabled={mutation.isPending}
            aria-invalid={!!form.formState.errors.newPassword} aria-describedby="new-password-error"
            {...form.register("newPassword")} />
          <p id="new-password-error" className="text-xs text-destructive">{form.formState.errors.newPassword?.message}</p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="confirm-password" className="type-form-label text-muted-foreground">Xác nhận mật khẩu mới</label>
          <NewPasswordInput id="confirm-password" confirmation
            disabled={mutation.isPending} aria-invalid={!!form.formState.errors.confirmPassword}
            aria-describedby="confirm-password-error" {...form.register("confirmPassword")} />
          <p id="confirm-password-error" className="text-xs text-destructive">{form.formState.errors.confirmPassword?.message}</p>
        </div>
        {form.formState.errors.root?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.root.message}</p>}
        <Button type="submit" className="mt-2 w-full cursor-pointer rounded-xl py-5 font-medium" disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
          {mutation.isPending ? "Đang đặt lại mật khẩu..." : "Đặt lại mật khẩu"}
        </Button>
      </form>
    </AuthPageCard>
  );
};
