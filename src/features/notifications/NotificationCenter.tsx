import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Settings, ArrowRight, Bell, CheckCheck, ListFilter, Loader2, WifiOff, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { categories, dayGroup, type Notice } from "./notifications";
import { useNotificationActions, useNotifications, useUnreadCount } from "./useNotifications";
import { NotificationItem } from "./NotificationItem";

type Props = { close?: () => void };
type Category = keyof typeof categories;

function NotificationHeader({ count, close }: Props & { count: number }) {
  const change = useNotificationActions();
  const mobile = useIsMobile();
  const label = "Đánh dấu đã đọc tất cả";
  const Heading = close ? "h2" : "h1";
  const action = (
    <Button variant={close ? "ghost" : "outline"} size={close ? "icon" : "default"}
      className={close ? "max-md:size-11" : "max-md:min-h-11"} aria-label={label}
      disabled={!count || change.isPending} onClick={() => change.mutate({ action: "read-all" })}>
      {change.isPending ? <Loader2 className="animate-spin" /> : <CheckCheck />}
      {!close && label}
    </Button>
  );
  return (
    <header className={cn("flex shrink-0 flex-wrap justify-between gap-2", close ? "items-center px-4 pt-2 md:pt-4" : "items-start")}>
      <div>
        <Heading className={close ? "type-card-title flex items-center gap-2" : "type-page-title"}>
          Thông báo
          {!!close && count > 0 && <Badge variant="secondary">{count > 99 ? "99+" : count}</Badge>}
        </Heading>
        {!close && <p className="type-body-relaxed mt-2 text-muted-foreground">Theo dõi hoạt động trong không gian học tập của bạn.</p>}
      </div>
      <div className="flex items-center">
        <Link to="/profile?tab=notifications" onClick={close} aria-label="Cài đặt thông báo" title="Cài đặt thông báo"
          className="mr-1 grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><Settings className="size-4" /></Link>
        {close && !count ? null : close && !mobile ? (
          <Tooltip>
            <TooltipTrigger render={action} />
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ) : action}
        {close && mobile && <Button size="icon" variant="ghost" className="size-11" onClick={close} aria-label="Đóng thông báo"><X /></Button>}
      </div>
    </header>
  );
}

function NotificationFilter({ compact, count, category, setCategory }: {
  compact: boolean; count: number; category: Category; setCategory: (value: Category) => void;
}) {
  return (
    <div className={cn("flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2", compact ? "border-b px-4" : "max-sm:pb-2")}>
      <TabsList variant="line" aria-label="Trạng thái thông báo" className="gap-3 p-0 group-data-horizontal/tabs:h-12">
        <TabsTrigger value="all" className="px-1 group-data-horizontal/tabs:after:bottom-0">Tất cả</TabsTrigger>
        <TabsTrigger value="unread" className="px-1 group-data-horizontal/tabs:after:bottom-0">
          Chưa đọc {count > 0 && <Badge variant="secondary" className="tabular-nums">{count}</Badge>}
        </TabsTrigger>
      </TabsList>
      {!compact && (
        <Select value={category} onValueChange={value => { if (value) setCategory(value); }}>
          <SelectTrigger aria-label="Loại thông báo" className="min-w-44 max-sm:w-full max-md:min-h-11">
            <ListFilter className="size-4 text-muted-foreground" />
            <SelectValue className="flex-1">{categories[category]}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end">
            {Object.entries(categories).map(([value, title]) =>
              <SelectItem key={value} value={value} className="max-md:min-h-11">{title}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function CompactEmptyState({ unread = false }: { unread?: boolean }) {
  return (
    <div className="flex flex-col items-center px-5 py-7 text-center">
      <div className="mb-3 grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
        {unread ? <CheckCheck className="size-5" /> : <Bell className="size-5" />}
      </div>
      <p className="type-body font-medium">{unread ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo"}</p>
      <p className="type-meta mt-1 text-muted-foreground">Hoạt động mới sẽ xuất hiện tại đây.</p>
    </div>
  );
}

function EmptyState({ filtered, unread, reset }: { filtered: boolean; unread: boolean; reset: () => void }) {
  const Icon = filtered ? ListFilter : unread ? CheckCheck : Bell;
  return (
    <div className="mx-1 my-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed px-5 py-10 text-center">
      <span className="mb-1 grid size-10 place-items-center rounded-xl bg-muted"><Icon className="size-5" /></span>
      <h3 className="type-card-title">{filtered ? "Không tìm thấy thông báo phù hợp" : unread ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo"}</h3>
      {filtered || unread ? <Button variant="outline" className="mt-2 max-md:min-h-11" onClick={reset}>
        {filtered ? "Đặt lại bộ lọc" : "Xem tất cả thông báo"}
      </Button> : <p className="type-body-relaxed max-w-xs text-muted-foreground">Các hoạt động mới trong không gian học tập sẽ xuất hiện tại đây.</p>}
    </div>
  );
}

function NotificationList({ items, close }: Props & { items: Notice[] }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const groups = new Map<string, Notice[]>();
  for (const item of items) {
    const name = dayGroup(new Date(item.createdAt), now);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)?.push(item);
  }
  return (
    <div className={close ? "pb-1" : "space-y-6"}>
      {Array.from(groups, ([name, rows]) => (
        <section key={name}>
          <h3 className={cn("text-sm font-medium text-muted-foreground", close ? "px-4 pt-3 pb-1" : "mb-2")}>{name}</h3>
          <div className={cn("divide-y divide-border", !close && "overflow-hidden rounded-2xl border border-border bg-card")}>
            {rows.map(n => <NotificationItem key={n.id} n={n} now={now} close={close} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

export function NotificationCenter({ close }: Props) {
  const compact = !!close;
  const [unread, setUnread] = useState(false);
  const [category, setCategory] = useState<Category>("ALL");
  const count = useUnreadCount().data ?? 0;
  const query = useNotifications(unread, category, compact);
  const items = query.data?.pages.flatMap(page => page.items) ?? [];
  const tab = unread ? "unread" : "all";
  return (
    <div className={compact ? "flex min-h-0 flex-1 flex-col" : "mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-6 md:p-8"}>
      <NotificationHeader count={count} close={close} />
      {compact && !unread && query.isSuccess && !items.length ? (
        <div className="mt-2 overflow-y-auto border-t md:mt-4">
          <CompactEmptyState />
        </div>
      ) : <Tabs value={tab} onValueChange={value => setUnread(value === "unread")}
        className={compact ? "min-h-0 gap-0" : "gap-5"}>
        <NotificationFilter category={category} setCategory={setCategory} compact={compact} count={count} />
        <TabsContent key={tab + category} value={tab}
          className={cn("min-h-0", compact && "overflow-y-auto overscroll-contain")}>
          {query.isPending ? (
            <div className="space-y-4 p-4" role="status" aria-label="Đang tải thông báo">
              {[0,1,2].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
            </div>
          ) : query.isError && !query.isFetchNextPageError ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center text-sm">
              <WifiOff className="size-5 text-muted-foreground" />Không thể tải thông báo.
              <Button variant="outline" onClick={() => query.refetch()}>Thử lại</Button>
            </div>
          ) : items.length ? <NotificationList items={items} close={close} /> :
            compact ? <CompactEmptyState unread={unread} /> : <EmptyState filtered={category !== "ALL"} unread={unread} reset={() => { setCategory("ALL"); setUnread(false); }} />}
          {!compact && query.hasNextPage && <Button className="mx-auto mt-6 flex max-md:min-h-11" variant="outline"
            disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {query.isFetchingNextPage && <Loader2 className="animate-spin" />}
            {query.isFetchNextPageError ? "Thử lại" : "Tải thêm"}
          </Button>}
        </TabsContent>
      </Tabs>}
      {compact && <Link to="/notifications" onClick={close}
        className="flex min-h-11 shrink-0 items-center justify-center gap-2 border-t p-3 text-sm font-medium hover:bg-muted">
        Xem tất cả thông báo <ArrowRight className="size-4" />
      </Link>}
    </div>
  );
}
