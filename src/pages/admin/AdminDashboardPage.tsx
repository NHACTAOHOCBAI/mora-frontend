import { formatTokenCount } from "./format-token-count";
import { Link } from 'react-router-dom';
import { CheckCircle2, Coins, Folder, Hash, RefreshCw, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminDashboard } from '@/features/admin/hooks/useAdminOperations';
import { StatusBadge, dateTime } from './admin-utils';
import { ConfiguredModels, ModelTokenUsage, TokenComposition } from './AdminAiModelUsage';
import { useState } from 'react';
import type { DocumentStatus } from '@/features/admin/services/admin-api';

const STATUS_COLORS: Record<DocumentStatus, string> = { READY: '#14b8a6', FAILED: '#f87171', UPLOADING: '#60a5fa', PARSING: '#818cf8', INDEXING: '#fbbf24' };
const STATUS_NAMES: Record<DocumentStatus, string> = { READY: 'Sẵn sàng', FAILED: 'Thất bại', UPLOADING: 'Đang tải lên', PARSING: 'Đang đọc', INDEXING: 'Đang lập chỉ mục' };
const OPERATION_NAMES: Record<string, string> = { chat_router: 'Định tuyến chat', chat_generation: 'Chat', rag_generation: 'Trả lời RAG', rag_evaluation: 'Kiểm định RAG', chat_summary: 'Tóm tắt chat', retrieval_embedding: 'Embedding truy xuất', document_indexing: 'Lập chỉ mục', pdf_parsing: 'Đọc PDF', study_generation: 'Tạo bộ ôn tập' };
const dashboardColumns = "grid min-w-0 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";
const VND_PER_USD = 26_000;
const tokens = (value: number) => new Intl.NumberFormat('vi-VN', { notation: value >= 1000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(value);
const vnd = (value: number) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} ₫`;
const usd = (value: number) => `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(value / VND_PER_USD)}`;

function Empty({ text, detail }: { text: string; detail?: string }) {
  return <div className="flex min-h-32 flex-col items-center justify-center text-center"><p className="text-sm font-medium">{text}</p>{detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}</div>;
}

export function AdminDashboardPage() {
  const [range, setRange] = useState(30);
  const [costCurrency, setCostCurrency] = useState<'VND' | 'USD'>('VND');
  const query = useAdminDashboard(range);
  if (query.isLoading) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>;
  if (query.isError || !query.data) return <div className="rounded-xl border border-dashed p-8 text-center"><p className="text-sm text-muted-foreground">Không tải được tổng quan hệ thống.</p><Button className="mt-4" variant="outline" onClick={() => void query.refetch()}><RefreshCw className="size-4" />Thử lại</Button></div>;

  const data = query.data;
  const usage = data.aiUsage ?? { totalTokens: 0, uncachedInputTokens: 0, cachedInputTokens: 0, outputTokens: 0, totalCostVnd: 0, requestCount: 0, daily: [], byOperation: [], byModel: [] };
  const totalDocuments = Math.max(data.totalDocuments, 1);
  const statusData = (Object.entries(data.documentStatusCounts) as [DocumentStatus, number][]).filter(([, count]) => count > 0).map(([status, value]) => ({ status, name: STATUS_NAMES[status], value, color: STATUS_COLORS[status] }));
  const cards = [
    { label: 'Thành viên', value: data.totalUsers, icon: Users }, { label: 'Không gian', value: data.totalSpaces, icon: Folder },
    { label: `Token · ${range} ngày`, value: tokens(usage.totalTokens), icon: Hash, exactValue: formatTokenCount(usage.totalTokens) }, { label: 'Chi phí AI ước tính', value: costCurrency === 'VND' ? vnd(usage.totalCostVnd) : usd(usage.totalCostVnd), icon: Coins, cost: true },
  ];
  const resourceData = data.activity.map(item => ({ date: item.date.slice(8), total: item.users + item.spaces + item.documents }));
  const operationData = usage.byOperation.slice(0, 6).map(item => ({ ...item, name: OPERATION_NAMES[item.key] ?? item.key }));
  return <div className="space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="type-page-title">Tổng quan hệ thống</h1><p className="mt-1 text-sm text-muted-foreground">Sức khỏe học liệu và mức dùng AI trong {range} ngày gần nhất.</p></div><div className="flex justify-between rounded-lg border bg-card p-1 max-md:[&_button]:flex-1">{[7, 30, 90].map(day => <Button key={day} size="sm" variant={range === day ? 'secondary' : 'ghost'} onClick={() => setRange(day)}>{day} ngày</Button>)}</div></header>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ label, value, icon: Icon, cost, exactValue }) => (
        <Card key={label} className="h-full min-w-0">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="type-meta text-muted-foreground">{label}</p>
                  {cost && (
                    <div className="inline-flex h-7 items-center rounded-md bg-muted p-0.5 text-xs font-medium">
                      <button type="button" aria-label="Hiển thị chi phí bằng VND" onClick={() => setCostCurrency('VND')}
                        className={`h-6 rounded px-2 transition-colors ${costCurrency === 'VND' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>VND</button>
                      <button type="button" title="Tỷ giá 26.000 ₫ / USD" aria-label="Hiển thị chi phí bằng USD, tỷ giá 26.000 đồng một đô la" onClick={() => setCostCurrency('USD')}
                        className={`h-6 rounded px-2 transition-colors ${costCurrency === 'USD' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>USD</button>
                    </div>
                  )}
                </div>
                <p title={exactValue}
                  className={`mt-2 text-2xl font-semibold tabular-nums ${cost ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>{value}</p>
              </div>
              <span className={`shrink-0 rounded-lg p-2.5 ${cost ? 'bg-emerald-500/10 text-emerald-700' : 'bg-muted'}`}><Icon className="size-5" /></span>
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
    <section aria-labelledby="dashboard-operations" className="min-w-0 space-y-3">
      <h2 id="dashboard-operations" className="type-section-title">Vận hành hệ thống</h2>
      <div className={dashboardColumns}>
        <Card><CardHeader><CardTitle className="type-card-title">Sức khỏe tài liệu</CardTitle><p className="type-meta text-muted-foreground">{Math.round(((data.documentStatusCounts.READY ?? 0) / totalDocuments) * 100)}% tài liệu đã sẵn sàng</p></CardHeader><CardContent>{statusData.length ? <div className="flex flex-col items-center gap-4 sm:flex-row"><div className="relative size-44 shrink-0"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={68} paddingAngle={3} stroke="var(--card)">{statusData.map(item => <Cell key={item.status} fill={item.color} />)}</Pie><Tooltip contentStyle={{ borderColor: 'var(--border)', borderRadius: 8, backgroundColor: 'var(--card)' }} formatter={value => [`${value} tài liệu`, 'Số lượng']} /></PieChart></ResponsiveContainer><div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-semibold tabular-nums">{data.totalDocuments}</span><span className="type-meta text-muted-foreground">tài liệu</span></div></div><div className="grid w-full gap-2">{statusData.map(item => <div key={item.status} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />{item.name}</span><span className="tabular-nums text-muted-foreground">{item.value} · {Math.round((item.value / totalDocuments) * 100)}%</span></div>)}</div></div> : <Empty text="Chưa có tài liệu để phân tích." />}</CardContent></Card>
        <Card><CardHeader><div><CardTitle className="type-card-title">Cần xử lý</CardTitle><p className="type-meta mt-1 text-muted-foreground">Tài liệu cần kiểm tra.</p></div>{data.failedDocuments.length > 0 && <CardAction><Button variant="ghost" size="sm" nativeButton={false} role="link" render={<Link to="/admin/documents?status=FAILED" />}>Xem lỗi</Button></CardAction>}</CardHeader><CardContent className="space-y-2">{data.failedDocuments.length ? data.failedDocuments.slice(0, 3).map(doc => <Link key={doc.id} to={`/admin/documents/${doc.id}`} className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/60"><span className="min-w-0"><span className="block truncate text-sm">{doc.name}</span><span className="type-meta text-muted-foreground">{doc.spaceName} · {dateTime(doc.failedAt)}</span></span><StatusBadge status={doc.status} /></Link>) : <div className="flex items-center gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3"><CheckCircle2 className="size-5 shrink-0 text-emerald-600" /><p className="text-sm text-muted-foreground">Hệ thống đang ổn định.</p></div>}</CardContent></Card>
      </div>
      <div className={dashboardColumns}>
        <Card><CardHeader><CardTitle className="type-card-title">Tài nguyên được tạo</CardTitle><p className="type-meta text-muted-foreground">Thành viên, Space và tài liệu mới</p></CardHeader><CardContent>{resourceData.some(item => item.total) ? <div className="h-44 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={resourceData}><defs><linearGradient id="resourceGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#94a3b8" /><stop offset="100%" stopColor="#475569" /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" /><XAxis minTickGap={12} dataKey="date" tickLine={false} axisLine={false} fontSize={11} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={28} /><Tooltip contentStyle={{ borderColor: 'var(--border)', borderRadius: 8, backgroundColor: 'var(--card)' }} cursor={{ fill: 'rgba(100, 116, 139, 0.05)' }} formatter={value => [value, 'Tài nguyên']} /><Bar dataKey="total" name="Tài nguyên" fill="url(#resourceGradient)" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <Empty text="Chưa có tài nguyên mới trong khoảng thời gian này." />}</CardContent></Card>
        <Card><CardHeader><div><CardTitle className="type-card-title">Hoạt động gần đây</CardTitle><p className="type-meta mt-1 text-muted-foreground">Các Space có hoạt động mới nhất.</p></div><CardAction><Button variant="ghost" size="sm" nativeButton={false} role="link" render={<Link to="/admin/spaces" />}>Xem tất cả</Button></CardAction></CardHeader><CardContent className="space-y-2">{data.recentSpaces.map(space => <Link key={space.id} to={`/admin/spaces/${space.id}`} className="flex max-sm:flex-col max-sm:items-start items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/60"><span className="flex min-w-0 items-center gap-3"><span className="rounded-md bg-muted p-2 text-muted-foreground"><Folder className="size-4" /></span><span className="min-w-0"><span className="block truncate text-sm">{space.name}</span><span className="type-meta text-muted-foreground">{space.ownerName} · {space.documentCount} tài liệu</span></span></span><span className="type-meta shrink-0 text-muted-foreground">{dateTime(space.lastActivityAt)}</span></Link>)}</CardContent></Card>
      </div>
    </section>
    <section aria-labelledby="dashboard-ai" className="min-w-0 space-y-3">
      <h2 id="dashboard-ai" className="type-section-title">Sử dụng AI</h2>
      <div className={dashboardColumns}>
        <Card><CardHeader><CardTitle className="type-card-title">Mức dùng AI</CardTitle><p className="type-meta text-muted-foreground">Token và chi phí ước tính theo ngày</p></CardHeader><CardContent>{usage.requestCount ? <div className="h-56 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={usage.daily}><defs><linearGradient id="aiCostGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2dd4bf" /><stop offset="100%" stopColor="#0f766e" /></linearGradient><linearGradient id="aiTokenGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a5b4fc" /><stop offset="100%" stopColor="#6366f1" /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" /><XAxis minTickGap={12} dataKey="date" tickLine={false} axisLine={false} fontSize={11} /><YAxis yAxisId="cost" tickFormatter={value => vnd(Number(value))} tickLine={false} axisLine={false} fontSize={11} width={72} /><YAxis yAxisId="tokens" orientation="right" tickFormatter={value => tokens(Number(value))} tickLine={false} axisLine={false} fontSize={11} width={42} /><Tooltip contentStyle={{ borderColor: 'var(--border)', borderRadius: 8, backgroundColor: 'var(--card)' }} cursor={{ fill: 'rgba(20, 184, 166, 0.05)' }} formatter={(value, name) => [name === 'Chi phí' ? vnd(Number(value)) : `${tokens(Number(value))} token`, name]} /><Bar yAxisId="cost" dataKey="costVnd" name="Chi phí" fill="url(#aiCostGradient)" radius={[5, 5, 0, 0]} /><Bar yAxisId="tokens" dataKey="totalTokens" name="Token" fill="url(#aiTokenGradient)" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <Empty text="Chưa có usage AI trong khoảng thời gian này." detail={usage.trackingStartedAt ? `Bắt đầu ghi nhận từ ${dateTime(usage.trackingStartedAt)}.` : 'Usage sẽ được ghi nhận từ khi tính năng được triển khai.'} />}</CardContent></Card>
        <TokenComposition counts={usage} />
      </div>
      <div className={dashboardColumns}>
        <ModelTokenUsage models={usage.byModel} />
        <ConfiguredModels />
      </div>
      <Card><CardHeader><CardTitle className="type-card-title">Chi phí theo tác vụ</CardTitle><p className="type-meta text-muted-foreground">Các tác vụ tốn chi phí nhiều nhất trong {range} ngày.</p></CardHeader><CardContent>{operationData.length ? <div className="space-y-3">{operationData.map(item => <div key={item.key}><div className="mb-1.5 flex max-sm:flex-col max-sm:items-start items-center justify-between gap-3 text-sm"><span className="truncate">{item.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{vnd(item.costVnd)} · {tokens(item.totalTokens)} token</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500" style={{ width: `${usage.totalCostVnd ? Math.max(2, (item.costVnd / usage.totalCostVnd) * 100) : 0}%` }} /></div></div>)}</div> : <Empty text="Chưa có tác vụ AI để phân bổ." />}</CardContent></Card>
    </section>
  </div>;
}
