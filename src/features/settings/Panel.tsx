import { type ReactNode, useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { getSession } from "@/features/auth/session";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";

export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="type-body w-full min-w-0 max-w-2xl space-y-5 [overflow-wrap:anywhere]">
      <div>
        <h2 className="type-section-title">{title}</h2>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Unsaved({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(() => dirty && !!getSession().token);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <Dialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open) blocker.reset?.();
      }}
    >
      <DialogContent>
        <DialogTitle>Bỏ thay đổi chưa lưu?</DialogTitle>
        <DialogDescription>Nếu rời mục này, các nội dung vừa nhập sẽ bị mất.</DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={() => blocker.reset?.()}>
            Ở lại
          </Button>
          <Button onClick={() => blocker.proceed?.()}>Bỏ thay đổi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Retry({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2">
      Không tải được dữ liệu.
      <Button variant="outline" onClick={retry}>
        Thử lại
      </Button>
    </div>
  );
}
