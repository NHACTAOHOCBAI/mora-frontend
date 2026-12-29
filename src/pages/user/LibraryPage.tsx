import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, ChevronLeft, ChevronRight, Grid2X2, LibraryBig, List, Search, SlidersHorizontal, Star, Upload, WifiOff, X } from "lucide-react";
import { ErrorView } from "@/components/shared/ErrorView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { BookmarkList, ContinueReading, Documents } from "@/features/library/Documents";
import { tabs, statuses, sorts, read, type Tab, type LibraryDoc, type Mark, type Page } from "@/features/library/library";

const empty = {
  ALL: [LibraryBig, "Thư viện chưa có tài liệu", "Tạo hoặc tham gia một Space để bắt đầu đọc tài liệu cùng nhóm."],
  FAVORITES: [Star, "Chưa có tài liệu yêu thích", "Nhấn ngôi sao bên cạnh tên tài liệu để lưu vào đây."],
  BOOKMARKS: [Bookmark, "Chưa có dấu trang", "Khi đọc PDF, chọn biểu tượng dấu trang để lưu trang cần xem lại."],
  UPLOADED: [Upload, "Bạn chưa tải lên tài liệu nào", "Mở Space mà bạn có quyền chỉnh sửa để tải lên PDF."],
} as const;

function option<T extends Record<string, string>>(options: T, raw: string | null, fallback: keyof T) {
  return raw && Object.hasOwn(options, raw) ? raw as keyof T : fallback;
}

function Filter({ title, value, choices, set }: {
  title: string; value: string; choices: Record<string, string>; set: (v: string) => void;
}) {
  return (
    <Select value={value} onValueChange={v => { if (v) set(v); }}>
      <SelectTrigger aria-label={title} className="min-w-0 max-md:w-full max-md:min-h-11 md:max-w-44">
        <SelectValue className="truncate">{choices[value] ?? title}</SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {Object.entries(choices).map(([key, label]) => (
          <SelectItem key={key} value={key} className="max-w-72 truncate max-md:min-h-11">{label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SearchBox({ value, marks }: { value: string; marks: boolean }) {
  const [draft, setDraft] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);
  if (previousValue !== value) {
    setPreviousValue(value);
    if (draft.trim() !== value) setDraft(value);
  }
  const [, setParams] = useSearchParams();
  useEffect(() => {
    if (draft.trim() === value) return;
    const timer = setTimeout(() => setParams(previous => {
      const next = new URLSearchParams(previous);
      if (draft.trim()) next.set("q", draft.trim());
      else next.delete("q");
      next.delete("page");
      return next;
    }, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [draft, value, setParams]);
  const placeholder = marks ? "Tìm tài liệu hoặc dấu trang" : "Tìm kiếm tài liệu";
  return (
    <div className="relative min-w-0 max-md:w-full md:flex-1">
      <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" aria-label={placeholder} placeholder={placeholder} value={draft}
        onChange={e => setDraft(e.target.value)} className="h-9 bg-card pl-9 max-md:h-11" />
    </div>
  );
}

export default function LibraryPage() {
  const uid = useAuth().user?.id;
  const [params, setParams] = useSearchParams();
  const mobile = useIsMobile();
  const pref = "mora.library.view." + uid;
  const [grid, setGrid] = useState(() => localStorage.getItem(pref) !== "list");
  const tab: Tab = option(tabs, params.get("tab"), "ALL");
  const marks = tab === "BOOKMARKS";
  const q = params.get("q")?.trim() || "";
  const page = Math.max(1, Math.min(10000000, parseInt(params.get("page") || "1", 10) || 1));
  const space = /^[1-9]\d*$/.test(params.get("spaceId") ?? "") ? String(params.get("spaceId")) : "ALL";
  const status = marks ? "ALL" : option(statuses, params.get("status"), "ALL");
  const sort = option(sorts, params.get("sort"), "NEWEST");
  const filtered = !!q || space !== "ALL" || status !== "ALL";
  const showRecent = tab === "ALL" && !filtered && page === 1;
  const filters = { q, page: page - 1, size: 12, spaceId: space === "ALL" ? undefined : space };
  const key = ["library", uid];
  const spaces = useQuery({
    staleTime: 0, gcTime: 0, refetchOnWindowFocus: true,
    queryKey: [...key, "spaces"],
    queryFn: ({ signal }) => read<{ id: number; name: string }[]>("/library/spaces", signal),
  });
  const recent = useQuery({
    staleTime: 0, gcTime: 0, refetchOnWindowFocus: true,
    queryKey: [...key, "recent"], enabled: showRecent,
    queryFn: ({ signal }) => read<LibraryDoc[]>("/library/recent", signal),
  });
  const docs = useQuery({
    staleTime: 0, gcTime: 0, refetchOnWindowFocus: true,
    queryKey: [...key, "docs", filters, tab, sort, status], enabled: !marks,
    queryFn: ({ signal }) => read<Page<LibraryDoc>>("/library/documents", signal, { ...filters, tab, sort, status }),
    refetchInterval: query => query.state.data?.data.some(d => !["READY", "FAILED"].includes(d.status)) ? 5000 : false,
  });
  const bookmarks = useQuery({
    staleTime: 0, gcTime: 0, refetchOnWindowFocus: true,
    queryKey: [...key, "bookmarks", filters], enabled: marks,
    queryFn: ({ signal }) => read<Page<Mark>>("/library/bookmarks", signal, filters),
  });
  const query = marks ? bookmarks : docs;
  const total = query.data?.meta.pagination.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 12));
  useEffect(() => {
    if (!query.isSuccess || page <= pages) return;
    const next = new URLSearchParams(params);
    next.set("page", String(pages));
    setParams(next, { replace: true });
  }, [query.isSuccess, page, pages, params, setParams]);

  function update(name: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value === "ALL" || value === "NEWEST" || (name === "page" && value === "1")) next.delete(name);
    else next.set(name, value);
    if (value === "BOOKMARKS") { next.delete("status"); next.delete("sort"); }
    setParams(next);
  }
  const reset = () => setParams(tab === "ALL" ? {} : { tab });
  const choices = { ALL: "Tất cả Space", ...Object.fromEntries((spaces.data ?? []).map(s => [String(s.id), s.name])) };
  const controls = <>
    <Filter title="Space" value={space} choices={choices} set={v => update("spaceId", v)} />
    {!marks && <>
      <Filter title="Trạng thái" value={status} choices={statuses} set={v => update("status", v)} />
      <Filter title="Sắp xếp" value={sort} choices={sorts} set={v => update("sort", v)} />
    </>}
  </>;
  const [Icon, title, description] = empty[tab];
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-6 p-4 sm:p-6 md:p-8">
      <header>
        <h1 className="type-page-title">Thư viện</h1>
        <p className="type-body-relaxed mt-2 text-muted-foreground">Tìm và tiếp tục đọc tài liệu từ các không gian học tập.</p>
      </header>
      {showRecent && recent.isSuccess && <ContinueReading docs={recent.data} />}
      <Tabs value={tab} onValueChange={v => update("tab", String(v))} className="min-w-0 gap-4">
        <div className="overflow-x-auto">
          <TabsList variant="line" aria-label="Thư viện" className="gap-4 p-0 group-data-horizontal/tabs:h-12">
            {Object.entries(tabs).map(([id, label]) => <TabsTrigger key={id} value={id}
              className="px-1 group-data-horizontal/tabs:after:bottom-0">{label}</TabsTrigger>)}
          </TabsList>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} marks={marks} />
          {mobile ? (
            <Sheet>
              <SheetTrigger render={<Button variant="outline" className="min-h-11" />}>
                <SlidersHorizontal />Bộ lọc{!marks && " và sắp xếp"}
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl p-4 pb-6">
                <SheetTitle>Lọc tài liệu</SheetTitle>
                {controls}
                <SheetClose render={<Button className="min-h-11" />}>Xem kết quả</SheetClose>
              </SheetContent>
            </Sheet>
          ) : controls}
          {!marks && <div className="ml-auto flex rounded-lg border bg-card p-0.5">
            {[true,false].map(mode => <Button key={String(mode)} variant={mode === grid ? "secondary" : "ghost"}
              size="icon" className="max-md:size-11" aria-pressed={mode === grid} aria-label={mode ? "Dạng lưới" : "Dạng danh sách"}
              onClick={() => { setGrid(mode); localStorage.setItem(pref, mode ? "grid" : "list"); }}>
              {mode ? <Grid2X2 /> : <List />}
            </Button>)}
          </div>}
        </div>
        <TabsContent key={tab} value={tab} className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-2 text-muted-foreground" aria-live="polite">
            <span>{query.isSuccess && (total + (marks ? " dấu trang" : " tài liệu"))}</span>
            {filtered && <Button variant="ghost" size="sm" onClick={reset}><X />Xóa bộ lọc</Button>}
          </div>
          {query.isPending ? (
            <div className={grid && !marks ? "grid gap-4 md:grid-cols-2 lg:grid-cols-3" : "space-y-2"}>
              {Array.from({length: 6}, (_, i) => <Skeleton key={i} className={grid && !marks ? "h-44 rounded-2xl" : "h-16 rounded-xl"} />)}
            </div>
          ) : query.isError ? (
            <ErrorView icon={<WifiOff />} title="Không thể tải thư viện" description="Kiểm tra kết nối và thử tải lại.">
              <Button onClick={() => query.refetch()}>Thử lại</Button>
            </ErrorView>
          ) : !total ? (
            <section className="space-y-2 rounded-2xl border border-dashed px-5 py-12 text-center">
              <Icon className="mx-auto mb-4 size-7 text-muted-foreground" />
              <h2 className="type-card-title">{filtered ? "Không tìm thấy kết quả phù hợp" : title}</h2>
              {!filtered && <p className="type-body-relaxed text-muted-foreground">{description}</p>}
              {filtered ? <Button variant="outline" className="mt-3" onClick={reset}>Đặt lại bộ lọc</Button>
                : <Button variant="outline" className="mt-3" nativeButton={false} role="link" render={<Link to="/app" />}>Đến không gian học tập</Button>}
            </section>
          ) : marks ? <BookmarkList marks={bookmarks.data?.data ?? []} /> : <Documents docs={docs.data?.data ?? []} grid={grid} />}
          {pages > 1 && <nav aria-label="Phân trang" className="flex items-center justify-center gap-4">
            <Button variant="outline" size="icon" disabled={page <= 1} aria-label="Trang trước" onClick={() => update("page", String(page - 1))}><ChevronLeft /></Button>
            <span>Trang {page} / {pages}</span>
            <Button variant="outline" size="icon" disabled={page >= pages} aria-label="Trang sau" onClick={() => update("page", String(page + 1))}><ChevronRight /></Button>
          </nav>}
        </TabsContent>
      </Tabs>
    </div>
  );
}
