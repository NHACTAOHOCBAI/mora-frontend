import { useAuthRedirect } from "@/features/auth/hooks/useAuthRedirect";
import { GoogleSignInButton } from "@/features/auth/components/GoogleSignInButton";
import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api-error";
import { DotPattern } from "@/components/ui/dot-pattern";
import { BorderBeam } from "@/components/ui/border-beam";

const loginSchema = z.object({
  email: z.string().min(1, "Email không được để trống").email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải chứa ít nhất 6 ký tự"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { authHref } = useAuthRedirect();
  const { login, isLoggingIn, loginWithGoogle, isLoggingInWithGoogle } = useAuth();
  const busy = isLoggingIn || isLoggingInWithGoogle;
  const [searchParams, setSearchParams] = useSearchParams();

  React.useEffect(() => {
    if (searchParams.get("expired") === "true") {
      toast.error("Phiên làm việc của bạn đã hết hạn. Vui lòng đăng nhập lại.");
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("expired");
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    if (busy) return;
    try {
      await login({
        email: data.email,
        password: data.password,
      });
      toast.success("Đăng nhập thành công!");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  const onGoogleCredential = async (credential: string) => {
    try {
      await loginWithGoogle(credential);
      toast.success("Đăng nhập thành công!");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="relative flex-1 flex items-center justify-center overflow-hidden px-4 py-6 sm:p-6">
      <DotPattern
        width={24}
        height={24}
        cx={1}
        cy={1}
        cr={1.5}
        className="fill-neutral-300 text-neutral-300 dark:fill-neutral-600/50 dark:text-neutral-600/50 [mask-image:radial-gradient(800px_circle_at_center,white,transparent)]"
        glow={true}
      />

      {/* Main Content */}
      <Card className="relative z-10 overflow-hidden w-full min-w-0 max-w-md border p-5 sm:p-8 border-border bg-card/90 rounded-2xl">
        <BorderBeam size={300} duration={8} />
        <div className="space-y-2 text-center">
          <h1 className="type-page-title">
            Chào mừng trở lại
          </h1>
          <p className="type-body text-muted-foreground">
            Đăng nhập tài khoản Mora của bạn
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4 [&_input:not([type=checkbox])]:text-base sm:[&_input:not([type=checkbox])]:text-sm">
          <div className="space-y-1.5">
            <label className="type-form-label text-muted-foreground">
              Địa chỉ Email
            </label>
            <Input
              type="text"
              placeholder="email@example.com"
              disabled={busy}
              {...register("email")}
            />
            {errors.email && (
              <span className="text-xs text-destructive font-medium">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="type-form-label text-muted-foreground">
              Mật khẩu
            </label>
            <Input
              type="password"
              placeholder="••••••••"
              disabled={busy}
              {...register("password")}
            />
            {errors.password && (
              <span className="text-xs text-destructive font-medium">
                {errors.password.message}
              </span>
            )}
          </div>

          <div className="flex justify-end">
            <Link to={authHref("/forgot-password")} className="rounded text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring">Quên mật khẩu?</Link>
          </div>
          <Button
            type="submit"
            disabled={busy}
            className="w-full mt-2 cursor-pointer py-5 rounded-xl font-medium"
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Đang đăng nhập...
              </>
            ) : (
              "Đăng nhập"
            )}
          </Button>
        </form>
        <GoogleSignInButton busy={busy} onCredential={onGoogleCredential} />
        {isLoggingInWithGoogle && (
          <p role="status" className="mt-2 text-center text-sm text-muted-foreground">
            Đang đăng nhập bằng Google…
          </p>
        )}

        <div className="text-center text-sm text-muted-foreground mt-6">
          Chưa có tài khoản?{" "}
          <Link
            to={authHref("/register")}
            className="font-semibold text-foreground hover:underline"
          >
            Đăng ký ngay
          </Link>
        </div>
      </Card>
    </div>
  );
};
