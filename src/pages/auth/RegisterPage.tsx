import { NewPasswordInput } from "@/features/auth/components/NewPasswordInput";
import { useAuthRedirect } from "@/features/auth/hooks/useAuthRedirect";
import React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api-error";
import { DotPattern } from "@/components/ui/dot-pattern";
import { BorderBeam } from "@/components/ui/border-beam";
import { Checkbox } from "@/components/ui/checkbox";

const registerSchema = z
  .object({
    email: z
      .string()
      .min(1, "Email không được để trống")
      .email("Email không đúng định dạng")
      .max(100, "Email không được quá 100 ký tự"),
    fullName: z
      .string()
      .min(1, "Họ tên không được để trống")
      .max(100, "Họ tên không được quá 100 ký tự"),
    password: z
      .string()
      .min(6, "Mật khẩu phải chứa ít nhất 6 ký tự")
      .refine(value => new TextEncoder().encode(value).length <= 72, "Mật khẩu quá dài. Hãy nhập mật khẩu ngắn hơn."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận lại mật khẩu"),
    acceptsTerms: z.boolean().refine(Boolean, "Bạn cần đồng ý Điều khoản sử dụng"),
    acceptsPrivacy: z.boolean().refine(Boolean, "Bạn cần đồng ý Chính sách quyền riêng tư"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { authHref } = useAuthRedirect();
  const { register: registerUser, isRegistering } = useAuth();

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      fullName: "",
      password: "",
      confirmPassword: "",
      acceptsTerms: false,
      acceptsPrivacy: false,
    },
  });

  const [acceptsTerms, acceptsPrivacy] = useWatch({ control, name: ["acceptsTerms", "acceptsPrivacy"] });

  const onSubmit = async (data: RegisterFormValues) => {
    try {
      await registerUser({
        email: data.email,
        fullName: data.fullName,
        password: data.password,
        acceptsTerms: data.acceptsTerms,
        acceptsPrivacy: data.acceptsPrivacy,
      });
      toast.success("Đăng ký thành công! Sau khi đăng nhập, bạn có thể xác thực email trong Cài đặt tài khoản.");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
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
            Tạo tài khoản
          </h1>
          <p className="type-body text-muted-foreground">
            Bắt đầu khám phá không gian học tập Mora
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4 [&_input:not([type=checkbox])]:text-base sm:[&_input:not([type=checkbox])]:text-sm">
          <div className="space-y-1.5">
            <label className="type-form-label text-muted-foreground">
              Họ và tên
            </label>
            <Input
              type="text"
              placeholder="Nhập họ và tên đầy đủ"
              disabled={isRegistering}
              {...register("fullName")}
            />
            {errors.fullName && (
              <span className="text-xs text-destructive font-medium">
                {errors.fullName.message}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="type-form-label text-muted-foreground">
              Địa chỉ Email
            </label>
            <Input
              type="email"
              placeholder="email@example.com"
              disabled={isRegistering}
              {...register("email")}
            />
            {errors.email && (
              <span className="text-xs text-destructive font-medium">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="type-form-label text-muted-foreground">
              Mật khẩu
            </label>
            <NewPasswordInput id="password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              placeholder="••••••••"
              disabled={isRegistering}
              {...register("password")}
            />
            {errors.password && (
              <span id="password-error" className="text-xs text-destructive font-medium">
                {errors.password.message}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirmPassword" className="type-form-label text-muted-foreground">
              Xác nhận mật khẩu
            </label>
            <NewPasswordInput id="confirmPassword" confirmation
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
              placeholder="••••••••"
              disabled={isRegistering}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <span id="confirmPassword-error" className="text-xs text-destructive font-medium">
                {errors.confirmPassword.message}
              </span>
            )}
          </div>

          <Button
            type="submit"
            disabled={isRegistering}
            className="w-full mt-2 cursor-pointer py-5 rounded-xl font-medium"
          >
            {isRegistering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Đang đăng ký...
              </>
            ) : (
              "Đăng ký tài khoản"
            )}
          </Button>

          <div className="space-y-3 pt-1 text-sm text-muted-foreground">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <Checkbox className="mt-0.5" disabled={isRegistering} checked={acceptsTerms} onCheckedChange={(checked) => setValue("acceptsTerms", checked === true, { shouldValidate: true })} />
              <span>Tôi đồng ý với <Link to="/terms" className="font-medium text-foreground underline underline-offset-4">Điều khoản sử dụng</Link>.</span>
            </label>
            {errors.acceptsTerms && <span className="block text-xs text-destructive font-medium">{errors.acceptsTerms.message}</span>}
            <label className="flex items-start gap-2.5 cursor-pointer">
              <Checkbox className="mt-0.5" disabled={isRegistering} checked={acceptsPrivacy} onCheckedChange={(checked) => setValue("acceptsPrivacy", checked === true, { shouldValidate: true })} />
              <span>Tôi đã đọc và đồng ý với <Link to="/privacy" className="font-medium text-foreground underline underline-offset-4">Chính sách quyền riêng tư</Link>.</span>
            </label>
            {errors.acceptsPrivacy && <span className="block text-xs text-destructive font-medium">{errors.acceptsPrivacy.message}</span>}
          </div>
        </form>

        <div className="text-center text-sm text-muted-foreground mt-6">
          Đã có tài khoản?{" "}
          <Link
            to={authHref("/login")}
            className="font-semibold text-foreground hover:underline"
          >
            Đăng nhập
          </Link>
        </div>
      </Card>
    </div>
  );
};
