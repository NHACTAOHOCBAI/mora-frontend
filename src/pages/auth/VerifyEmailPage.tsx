import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { account } from "@/features/settings/account";
import { MailCheck } from "lucide-react";

export default function VerifyEmailPage() {
  const cache = useQueryClient();
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get("token") ?? "");
  const verify = useMutation({
    mutationFn: () => account.verify(token),
    onSuccess: () => {
      window.history.replaceState(history.state, "", "/verify-email");
      void cache.invalidateQueries({ queryKey: ["currentUser"] });
    },
  });
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <MailCheck className="mx-auto mb-5 size-9" />
      <h1 className="type-page-title">{verify.isSuccess ? "Đã xác thực email" : "Xác thực email"}</h1>
      <p role="status" className="type-body my-5 text-muted-foreground">
        {verify.isSuccess
          ? "Địa chỉ email của bạn đã được xác nhận."
          : !token
            ? "Liên kết thiếu mã xác thực."
            : (verify.error?.message ??
              "Chọn xác thực để xác nhận bạn sở hữu địa chỉ email nhận được thư này.")}
      </p>
      {token && !verify.isSuccess && (
        <Button className="h-11 w-full" disabled={verify.isPending} onClick={() => verify.mutate()}>
          {verify.isPending ? "Đang xác thực…" : "Xác thực email"}
        </Button>
      )}
      <Link className="mt-5 block underline" to="/profile?tab=security">
        {!token || verify.isError ? "Mở cài đặt để yêu cầu liên kết mới" : "Về cài đặt tài khoản"}
      </Link>
    </main>
  );
}
