import { Link, useNavigate } from "react-router-dom";
import { Bookmark, BookOpen, Ellipsis, FileText, Folder, Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date-time";
import { useIsMobile } from "@/hooks/use-mobile";
import { readerUrl, useFavorite, type LibraryDoc, type Mark } from "./library";
import { BookmarkActions, FavoriteButton } from "./ReadingTools";

const labels = { READY: "Sẵn sàng", UPLOADING: "Đang tải lên", PARSING: "Đang phân tích", INDEXING: "Đang lập chỉ mục", FAILED: "Thất bại" };
const size = (bytes: number) => !bytes ? "—" : bytes < 1048576 ? Math.ceil(bytes / 1024) + " KB" : (bytes / 1048576).toFixed(1) + " MB";
const date = (time?: string) => formatDate(time, { dateStyle: "short" }, "Chưa mở");
const fileUrl = (d: LibraryDoc) => readerUrl(d.spaceId, d.id);

function Status({ doc }: { doc: LibraryDoc }) {
  const processing = doc.status !== "READY" && doc.status !== "FAILED";
  return <Badge variant={doc.status === "FAILED" ? "destructive" : "secondary"}>
    {processing && <Loader2 className="size-3 animate-spin" />}{labels[doc.status]}
  </Badge>;
}

function Actions({ doc }: { doc: LibraryDoc }) {
  const navigate = useNavigate();
  const favorite = useFavorite(doc.id);
  const ready = doc.status === "READY";
  return <div className="flex shrink-0 items-center">
    <FavoriteButton id={doc.id} favorite={doc.favorite} />
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon" variant="ghost" className="max-md:size-11" aria-label={"Tùy chọn " + doc.name} />}>
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 max-md:[&_[role=menuitem]]:min-h-11">
        <DropdownMenuItem onClick={() => navigate(fileUrl(doc))}><FileText />{ready ? "Mở tài liệu" : "Xem trạng thái trong Space"}</DropdownMenuItem>
        {ready && !!doc.lastReadPage && <DropdownMenuItem onClick={() => navigate(readerUrl(doc.spaceId, doc.id, doc.lastReadPage))}>
          <BookOpen />Đọc tiếp từ trang {doc.lastReadPage}
        </DropdownMenuItem>}
        <DropdownMenuItem disabled={favorite.isPending} onClick={() => favorite.mutate(!doc.favorite)}>
          <Star />{doc.favorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
        </DropdownMenuItem>
        {ready && <DropdownMenuItem onClick={() => navigate(readerUrl(doc.spaceId, doc.id, undefined, true))}>
          <Bookmark />Xem dấu trang ({doc.bookmarkCount})
        </DropdownMenuItem>}
        <DropdownMenuItem onClick={() => navigate("/space/" + doc.spaceId)}><Folder />Đi đến Space</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;
}

function FileName({ doc }: { doc: LibraryDoc }) {
  return <Link to={fileUrl(doc)} title={doc.name}
    className="type-card-title block truncate hover:underline focus-visible:outline-ring">{doc.name}</Link>;
}

function Card({ doc, recent = false }: { doc: LibraryDoc; recent?: boolean }) {
  const position = doc.lastReadPage && doc.pageCount ? doc.lastReadPage * 100 / doc.pageCount : 0;
  return <article className={cn("relative min-w-0 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/25 hover:shadow-sm",
    recent && "w-[82%] shrink-0 snap-start md:w-auto")}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted"><FileText className="size-[18px]" /></span>
        {!recent && <Status doc={doc} />}
      </div>
      <div className="relative z-10 -mr-1">
        {recent ? <FavoriteButton id={doc.id} favorite={doc.favorite} /> : <Actions doc={doc} />}
      </div>
    </div>
    <Link to={readerUrl(doc.spaceId, doc.id, recent ? doc.lastReadPage : undefined)}
      className="type-card-title block truncate after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2" title={doc.name}>
      {doc.name}
    </Link>
    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
      <Folder className="size-3.5 shrink-0" /><span className="truncate" title={doc.spaceName}>{doc.spaceName}</span>
    </p>
    {recent ? <>
      <div className="mt-5 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: Math.min(100, position) + "%" }} />
      </div>
      <div className="type-meta mt-2 flex flex-wrap justify-between gap-1 text-muted-foreground">
        <span>Trang {doc.lastReadPage}{doc.pageCount ? " / " + doc.pageCount : ""}</span>
        <span>Đã mở {date(doc.lastOpenedAt)}</span>
      </div>
    </> : <div className="type-meta mt-4 space-y-1 text-muted-foreground">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span>{size(doc.fileSize)}{doc.pageCount ? " · " + doc.pageCount + " trang" : ""}{doc.lastReadPage ? " · Đọc tới trang " + doc.lastReadPage : ""}</span>
        {!!doc.bookmarkCount && <span className="inline-flex items-center gap-1"><Bookmark className="size-3" />{doc.bookmarkCount}</span>}
      </div>
      <p className="truncate">{doc.uploadedByMe ? "Bạn" : doc.uploadedByName || "Thành viên"} tải lên · {date(doc.createdAt)}</p>
    </div>}
  </article>;
}

export function ContinueReading({ docs }: { docs: LibraryDoc[] }) {
  if (!docs.length) return null;
  return <section>
    <h2 className="type-section-title mb-3">Đọc tiếp</h2>
    <div className="flex snap-x gap-4 overflow-x-auto p-0.5 md:grid md:grid-cols-3">
      {docs.map(doc => <Card key={doc.id} doc={doc} recent />)}
    </div>
  </section>;
}

export function Documents({ docs, grid }: { docs: LibraryDoc[]; grid: boolean }) {
  const mobile = useIsMobile();
  if (grid) return <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
    {docs.map(doc => <Card key={doc.id} doc={doc} />)}
  </div>;
  if (mobile) return <div className="divide-y rounded-2xl border bg-card">
    {docs.map(doc => <div key={doc.id} className="flex items-center gap-1 p-3">
      <div className="min-w-0 flex-1">
        <FileName doc={doc} />
        <p className="type-meta mb-2 truncate text-muted-foreground">{doc.spaceName} · {size(doc.fileSize)}</p>
        <Status doc={doc} />
      </div>
      <Actions doc={doc} />
    </div>)}
  </div>;
  return <div className="overflow-hidden rounded-2xl border bg-card">
    <Table className="table-fixed">
      <TableHeader><TableRow>
        <TableHead className="w-[30%] pl-4">Tài liệu</TableHead><TableHead>Space</TableHead>
        <TableHead className="w-32">Trạng thái</TableHead><TableHead className="w-24">Dung lượng</TableHead>
        <TableHead className="w-28">Đã mở</TableHead><TableHead className="w-20"><span className="sr-only">Thao tác</span></TableHead>
      </TableRow></TableHeader>
      <TableBody>{docs.map(doc => <TableRow key={doc.id}>
        <TableCell className="pl-4"><FileName doc={doc} />
          <p className="type-meta truncate text-muted-foreground">{doc.uploadedByName} · {date(doc.createdAt)}</p>
        </TableCell>
        <TableCell className="truncate" title={doc.spaceName}>{doc.spaceName}</TableCell>
        <TableCell><Status doc={doc} /></TableCell>
        <TableCell>{size(doc.fileSize)}</TableCell>
        <TableCell>{date(doc.lastOpenedAt)}</TableCell><TableCell><Actions doc={doc} /></TableCell>
      </TableRow>)}</TableBody>
    </Table>
  </div>;
}

export function BookmarkList({ marks }: { marks: Mark[] }) {
  return <div className="divide-y rounded-2xl border bg-card">{marks.map(m =>
    <div key={m.id} className="flex items-center gap-2 p-3 sm:gap-4 sm:p-5">
      <Bookmark className="hidden size-5 shrink-0 text-muted-foreground sm:block" />
      <Link className="min-w-0 flex-1 hover:underline" to={readerUrl(m.spaceId, m.documentId, m.pageNumber)}>
        <p className="type-card-title wrap-anywhere">{m.label}</p>
        <p className="type-body flex gap-1"><span className="truncate">{m.documentName}</span><span className="shrink-0">· Trang {m.pageNumber}</span></p>
        <p className="type-meta truncate text-muted-foreground">{m.spaceName} · {date(m.createdAt)}</p>
      </Link>
      <div className="flex"><BookmarkActions mark={m} documentId={m.documentId} page={m.pageNumber} /></div>
    </div>)}</div>;
}
