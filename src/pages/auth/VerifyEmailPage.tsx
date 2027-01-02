import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthPageCard } from "@/features/auth/components/AuthPageCard";
import { useAuthRedirect } from "@/features/auth/hooks/useAuthRedirect";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { account } from "@/features/settings/account";
import { apiClient } from "@/services/api-client";
import { getErrorMessage } from "@/lib/api-error";

function ResendForm() {
  const { state } = useLocation();
  const [email, setEmail] = useState<string>(state?.email ?? "");
  const [retryAt, setRetryAt] = useState<number>(state?.retryAt ?? 0);
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  const resend = useMutation({
    mutationFn: () => apiClient.post("/auth/resend-verification", { email: email.trim() }),
    onSuccess: () => {
      const start = Date.now();
      setNow(start);
      setRetryAt(start + 60000);
    },
  });

  return (
    <form className="mt-4 space-y-4" onSubmit={event => {
      event.preventDefault();
      if (!waiting && !resend.isPending) resend.mutate();
    }}>
      {state?.email ? <p className="text-center text-sm font-medium break-all">{email}</p> :
        <Input type="email" autoComplete="email" aria-label="Email đăng ký" placeholder="Email đăng ký"
          required maxLength={100} value={email} disabled={waiting || resend.isPending}
          onChange={event => setEmail(event.target.value)} />}
      <Button type="submit" className="w-full rounded-xl py-5" disabled={waiting || resend.isPending}>
        {waiting ? `Gửi lại sau ${seconds} giây` : resend.isPending ? "Đang gửi…" : "Gửi lại email"}
      </Button>
      {resend.isSuccess && <p role="status" className="text-center text-sm text-muted-foreground">
        Nếu tài khoản cần xác nhận, hãy kiểm tra hộp thư và thư mục spam.
      </p>}
      {resend.isError && <p role="alert" className="text-sm text-destructive">{getErrorMessage(resend.error)}</p>}
    </form>
  );
}

export default function VerifyEmailPage() {
  const cache = useQueryClient();
  const { hash, state } = useLocation();
  const { authHref } = useAuthRedirect();
  const { isAuthenticated } = useAuth();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const verify = useMutation({
    mutationFn: () => account.verify(token ?? ""),
    onSuccess: () => {
      window.history.replaceState(history.state, "", "/verify-email");
      void cache.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });
  const title = verify.isSuccess ? "Đã xác nhận email" : token || !state?.email ? "Xác nhận email" : "Kiểm tra email";
  const description = verify.isSuccess ? "Email của bạn đã được xác nhận."
    : verify.isError ? getErrorMessage(verify.error)
    : token ? "Bấm xác nhận để hoàn tất đăng ký Mora."
    : state?.retryAt ? "Mở liên kết trong thư trong vòng 30 phút để xác nhận email trước khi đăng nhập."
    : "Bạn cần xác nhận email trước khi đăng nhập. Hãy yêu cầu liên kết mới nếu chưa nhận được thư.";

  return (
    <AuthPageCard title={title} description={description}>
      {token && !verify.isSuccess && (
        <Button className="mt-4 w-full rounded-xl py-5" disabled={verify.isPending} onClick={() => verify.mutate()}>
          {verify.isPending ? "Đang xác nhận…" : "Xác nhận email"}
        </Button>
      )}
      {!verify.isSuccess && (!token || verify.isError) && <ResendForm />}
      <Link className="mt-4 self-center text-sm font-semibold hover:underline"
        to={isAuthenticated ? "/profile?tab=security" : authHref("/login")}>
        {isAuthenticated ? "Về cài đặt tài khoản" : verify.isSuccess ? "Đăng nhập" : "Quay về đăng nhập"}
      </Link>
    </AuthPageCard>
  );
}
