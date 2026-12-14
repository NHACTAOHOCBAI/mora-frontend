import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, BookmarkPlus, Pencil, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { docPath, read, useBookmarkChange, useFavorite, type Mark } from "./library";

export function FavoriteButton({ id, favorite }: { id: number; favorite: boolean }) {
  const mutation = useFavorite(id);
  const active = mutation.isPending && !mutation.isError ? mutation.variables : favorite;
  const label = active ? "Bỏ yêu thích" : "Thêm vào yêu thích";
  return <Button variant="ghost" size="icon" className="max-md:size-11" title={label} aria-label={label}
    aria-pressed={active} disabled={mutation.isPending} onClick={() => mutation.mutate(!active)}>
    <Star className={active ? "fill-amber-400 text-amber-500" : "text-muted-foreground"} />
  </Button>;
}

export function BookmarkActions({ mark, documentId, page }: { mark?: Mark; documentId: number; page: number }) {
  const [open, setOpen] = useState(false);
  const change = useBookmarkChange();
  const title = mark ? "Đổi tên dấu trang" : "Đánh dấu trang " + page;
  return <>
    {mark ? <>
      <Button variant="ghost" size="icon" className="max-md:size-11" aria-label={title} onClick={() => setOpen(true)}><Pencil /></Button>
      <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Xóa dấu trang" disabled={change.isPending}
        onClick={() => change.mutate({ mark, remove: true })}><Trash2 /></Button>
    </> : <Button variant="outline" className="w-full max-md:min-h-11" onClick={() => setOpen(true)}><BookmarkPlus />{title}</Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          const label = String(new FormData(e.currentTarget).get("label") ?? "").trim();
          change.mutate({ mark, documentId, pageNumber: page, label }, { onSuccess: () => setOpen(false) });
        }}>
          <label className="grid gap-2 text-sm">Tên dấu trang (tùy chọn)
            <Input name="label" maxLength={200} defaultValue={mark?.label} placeholder={"Trang " + page} />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button type="submit" disabled={change.isPending}>Lưu</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}

export function BookmarkPanel({ id, page, initialOpen, jump }: {
  id: number; page: number; initialOpen?: boolean; jump: (page: number) => void;
}) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(!!initialOpen);
  const uid = useAuth().user?.id;
  const marks = useQuery({
    queryKey: ["library", uid, "marks", id],
    queryFn: ({ signal }) => read<Mark[]>(docPath(id) + "/bookmarks", signal),
    enabled: !!uid, gcTime: 0, staleTime: 0, refetchOnWindowFocus: true,
  });
  const saved = marks.data?.some(m => m.pageNumber === page);
  const trigger = <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Dấu trang" title="Dấu trang">
    <Bookmark className={saved ? "fill-current" : ""} />
  </Button>;
  const body = marks.isError ? <Button variant="outline" onClick={() => marks.refetch()}>Thử tải lại</Button>
    : marks.isPending ? <p className="type-meta">Đang tải…</p> : <>
      {!saved && <BookmarkActions documentId={id} page={page} />}
      <div className="max-h-[45dvh] divide-y overflow-y-auto">
        {!marks.data.length && <p className="py-4 text-center text-sm text-muted-foreground">Bạn chưa lưu trang nào.</p>}
        {marks.data.map(m => <div key={m.id} className="flex items-center py-2">
          <button className="min-h-11 min-w-0 flex-1 text-left text-sm wrap-anywhere hover:underline"
            onClick={() => { jump(m.pageNumber); setOpen(false); }}>{m.label}
            {m.label !== "Trang " + m.pageNumber && <span className="type-meta block text-muted-foreground">Trang {m.pageNumber}</span>}
          </button>
          <BookmarkActions mark={m} page={m.pageNumber} documentId={id} />
        </div>)}
      </div>
    </>;
  return mobile ? <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger render={trigger} /><SheetContent side="bottom" className="rounded-t-2xl p-4">
      <SheetTitle>Dấu trang</SheetTitle>{body}
    </SheetContent>
  </Sheet> : <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger render={trigger} /><PopoverContent side="bottom" align="end">
      <h3 className="type-card-title mb-3">Dấu trang</h3>{body}
    </PopoverContent>
  </Popover>;
}
