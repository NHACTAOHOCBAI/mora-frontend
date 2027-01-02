import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Sparkles } from "lucide-react";
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateSpace } from "../hooks/useSpace";
import { getErrorMessage } from "@/lib/api-error";
import { toast } from "sonner";
import { useEntitlement } from '@/features/billing/hooks/useEntitlement';

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nhập tên không gian học tập.")
    .max(100, "Tên không được vượt quá 100 ký tự."),
  description: z
    .string()
    .trim()
    .max(1024, "Mô tả không được vượt quá 1024 ký tự."),
});
type CreateValues = z.infer<typeof createSchema>;
interface CreateSpaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id:number) => void;
  returnFocus: RefObject<HTMLElement | null>;
}
export function CreateSpaceDialog({
  open,
  onOpenChange,
  onCreated,
  returnFocus,
}: CreateSpaceDialogProps) {
  const create = useCreateSpace();
  const entitlement = useEntitlement(open);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const content = contentRef.current;
    if (!open || !viewport || !content) return;

    const syncViewport = () => {
      const keyboardVisible = viewport.scale === 1 &&
        document.documentElement.clientHeight - viewport.height > 100;

      if (keyboardVisible) {
        content.style.setProperty("--create-space-center", `${viewport.offsetTop + viewport.height / 2}px`);
        content.style.setProperty("--create-space-height", `${viewport.height}px`);
      } else {
        content.style.removeProperty("--create-space-center");
        content.style.removeProperty("--create-space-height");
      }
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
    };
  }, [open]);

  const nameRef = useRef<HTMLInputElement | null>(null);
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: "", description: "" },
  });
  const nameField = form.register("name");
  const submit = form.handleSubmit((values) => {
    form.clearErrors("root");
    create.mutate(values, {
      onSuccess: (space) => {
        form.reset();
        onCreated(space.id);
        onOpenChange(false);
        toast.success("Đã tạo không gian học tập");
      },
      onError: (error) =>
        form.setError("root", { message: getErrorMessage(error) }),
    });
  });
  const changeOpen = (next: boolean) => {
    if (create.isPending) return;
    if (!next) form.reset();
    onOpenChange(next);
  };
  const atSpaceLimit = !!entitlement.data && !entitlement.data.unlimited && entitlement.data.ownedSpaces >= entitlement.data.maxOwnedSpaces;
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        ref={contentRef}
        className="top-[var(--create-space-center,50%)] max-h-[calc(var(--create-space-height,100dvh)-1rem)] overflow-y-auto overscroll-contain rounded-2xl sm:max-h-[min(85dvh,calc(var(--create-space-height,100dvh)-1rem))] sm:max-w-md [&_input]:text-base [&_textarea]:text-base sm:[&_input]:text-sm sm:[&_textarea]:text-sm"
        initialFocus={nameRef}
        finalFocus={returnFocus}
      >
        <DialogHeader className="pr-6 gap-1">
          <DialogTitle className="text-base font-semibold">
            Tạo không gian
          </DialogTitle>
          <DialogDescription>
            Đặt tên theo môn học, chủ đề hoặc nhóm của bạn.
          </DialogDescription>
        </DialogHeader>
        {atSpaceLimit ? <div className="space-y-4"><div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><p className="font-semibold">Bạn đã dùng hết số Space của gói {entitlement.data?.planName}.</p><p className="mt-1 text-muted-foreground">{entitlement.data?.plan === "TEAM" ? "Bạn đã đạt giới hạn của gói cao nhất." : "Nâng gói để tạo thêm không gian học tập."}</p></div><DialogFooter><Button type="button" variant="outline" onClick={() => changeOpen(false)}>Đóng</Button>{entitlement.data?.plan !== "TEAM" && <Button nativeButton={false} role="link" render={<Link to="/plans" onClick={() => changeOpen(false)} />}><Sparkles className="size-4" />Xem gói</Button>}</DialogFooter></div> : <form onSubmit={submit} className="space-y-4" noValidate>
          {entitlement.data && <p className="text-sm text-muted-foreground">
            {entitlement.data.unlimited ? "Không giới hạn số PDF" : `Tối đa ${entitlement.data.maxDocumentsPerSpace} PDF trong Space này`} · {entitlement.data.maxDocumentSizeBytes / 1048576} MB/tệp
          </p>}
          <div className="space-y-2">
            <label htmlFor="space-name" className="text-sm font-medium">
              Tên không gian
            </label>
            <Input
              id="space-name"
              {...nameField}
              ref={(element) => {
                nameField.ref(element);
                nameRef.current = element;
              }}
              disabled={create.isPending}
              placeholder="Ví dụ: Giải tích 1"
              aria-invalid={!!form.formState.errors.name}
              aria-describedby={
                form.formState.errors.name ? "space-name-error" : undefined
              }
            />
            {form.formState.errors.name && (
              <p
                id="space-name-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {form.formState.errors.name.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="space-description" className="text-sm font-medium">
              Mô tả{" "}
              <span className="font-normal text-muted-foreground">
                (tùy chọn)
              </span>
            </label>
            <Textarea
              id="space-description"
              {...form.register("description")}
              rows={3}
              disabled={create.isPending}
              placeholder="Bạn sẽ học hoặc trao đổi nội dung gì?"
              className="resize-none"
              aria-invalid={!!form.formState.errors.description}
              aria-describedby={
                form.formState.errors.description
                  ? "space-description-error"
                  : undefined
              }
            />
            {form.formState.errors.description && (
              <p
                id="space-description-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {form.formState.errors.description.message}
              </p>
            )}
          </div>
          {form.formState.errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={create.isPending}
              onClick={() => changeOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Loader2 className="size-4 animate-spin" />}
              {create.isPending ? "Đang tạo..." : "Tạo không gian"}
            </Button>
          </DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  );
}
