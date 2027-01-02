import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { planName } from '@/features/billing/pdf-limits';
import { dateTime, labels, upgrades, useUpgradeStats, type Status } from '@/features/billing/services/upgrades';
import { getErrorMessage } from '@/lib/api-error';

const statuses = Object.keys(labels) as Status[];
const field = 'rounded-lg border bg-background px-3 py-2 text-sm';
export default function PlanRequestsPage() {
  const [search, setSearch] = useSearchParams();
  const id = Number(search.get('id'));
  const [status, setStatus] = useState<Status | ''>('PENDING');
  const [plan, setPlan] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const stats = useUpgradeStats();
  const filters = { status: status || undefined, plan: plan || undefined, q, page };
  const list = useQuery({ queryKey: ['admin-upgrades', 'list', filters],
    queryFn: () => upgrades.list(filters), refetchInterval: 15000 });
  const detail = useQuery({ queryKey: ['admin-upgrades', 'item', id],
    queryFn: () => upgrades.detail(id), enabled: id > 0 });
  const item = detail.data;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 10));
  function close() {
    setSearch({}, { replace: true });
    setReason('');
    setRejecting(false);
  }
  const action = useMutation({
    mutationFn: upgrades.review,
    onSuccess: (_, input) => {
      toast.success(input.reason ? 'Đã từ chối yêu cầu.' : 'Đã duyệt và kích hoạt gói mới.');
      if (page && list.data?.items.length === 1) setPage(page - 1);
      close();
    },
    onError: error => toast.error(getErrorMessage(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin-upgrades'] }),
  });

  return <section className="min-w-0 space-y-5">
    <header>
      <h1 className="type-page-title">Yêu cầu nâng gói</h1>
      <p className="mt-1 text-sm text-muted-foreground">Yêu cầu chờ duyệt được xếp từ cũ đến mới. Gói mới bắt đầu khi bạn xác nhận duyệt.</p>
    </header>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {statuses.map(s => <button key={s} aria-pressed={status === s} onClick={() => {setStatus(s); setPage(0);}}
        className="rounded-xl border bg-card p-4 text-left aria-pressed:border-primary">
        <span className="text-sm text-muted-foreground">{labels[s]}</span>
        <strong className="mt-1 block text-2xl tabular-nums">{stats.data?.[s] ?? '—'}</strong>
      </button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <input className={field + ' min-w-0 flex-1 basis-56'} value={q} placeholder="Tìm theo tên hoặc email" aria-label="Tên hoặc email"
        onChange={e => {setQ(e.target.value); setPage(0);}} />
      <select className={field} aria-label="Trạng thái" value={status} onChange={e => {setStatus(e.target.value as Status | ''); setPage(0);}}>
        <option value="">Tất cả trạng thái</option>
        {statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}
      </select>
      <select className={field} aria-label="Gói yêu cầu" value={plan} onChange={e => {setPlan(e.target.value); setPage(0);}}>
        <option value="">Tất cả gói</option><option value="PRO">Pro</option><option value="TEAM">Team</option>
      </select>
    </div>
    <div className="divide-y rounded-xl border bg-card">
      {list.isPending ? <p className="p-5">Đang tải…</p> : list.isError ?
        <Button variant="outline" onClick={() => void list.refetch()}>Thử tải lại</Button> :
        !list.data.items.length ? <p className="p-6 text-center text-sm text-muted-foreground">Không có yêu cầu phù hợp.</p> :
        list.data.items.map(r => <div key={r.id} className="grid items-center gap-3 p-4 text-sm lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="min-w-0 break-words"><strong>{r.name}</strong><p className="text-muted-foreground">{r.email}</p></div>
          <span>{planName[r.currentPlan]} → {planName[r.requestedPlan]}</span>
          <span>{dateTime(r.createdAt)}</span>
          <span>{labels[r.status]}</span>
          <Button variant="outline" onClick={() => setSearch({ id: String(r.id) })}>{r.status === 'PENDING' ? 'Xét duyệt' : 'Chi tiết'}</Button>
        </div>)}
    </div>
    <div className="flex items-center justify-end gap-3 text-sm">
      <Button variant="outline" disabled={!page} onClick={() => setPage(page-1)}>Trước</Button>
      {page+1} / {pages}
      <Button variant="outline" disabled={page+1 >= pages} onClick={() => setPage(page+1)}>Sau</Button>
    </div>
    <Dialog open={id > 0} onOpenChange={open => {if (!open && !action.isPending) close();}}>
      <DialogContent className="max-h-[90dvh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Yêu cầu nâng gói #{id}</DialogTitle>
          <DialogDescription>{detail.isError ? 'Không thể tải yêu cầu.' : item ? labels[item.status] : 'Đang tải…'}</DialogDescription>
        </DialogHeader>
        {item && <div className="space-y-3 break-words text-sm">
          <p>{item.name} · {item.email}</p>
          <p className="text-lg font-semibold">{planName[item.currentPlan]} → {planName[item.requestedPlan]}</p>
          <p>Gửi lúc {dateTime(item.createdAt)}</p>
          {item.reviewedAt && <p>{item.reviewedBy} · {dateTime(item.reviewedAt)}</p>}
          {item.cancelledAt && <p>Hủy lúc {dateTime(item.cancelledAt)}</p>}
          {item.rejectionReason && <p>Lý do từ chối: {item.rejectionReason}</p>}
          {item.status === 'PENDING' && (rejecting ?
            <label className="block">Lý do từ chối (bắt buộc)
              <textarea className={field+' mt-2 block w-full'} rows={4} maxLength={500} required
                value={reason} onChange={e => setReason(e.target.value)} />
              <span className="text-xs text-muted-foreground">{reason.length}/500 · Người dùng sẽ thấy lý do này.</span>
            </label> : <p>Xác nhận duyệt sẽ kích hoạt gói mới và bắt đầu chu kỳ mới ngay lập tức.</p>)}
        </div>}
        {item?.status === 'PENDING' && <DialogFooter>
          <Button variant="outline" disabled={action.isPending} onClick={() => setRejecting(!rejecting)}>{rejecting ? 'Quay lại' : 'Từ chối'}</Button>
          <Button variant={rejecting ? 'destructive' : 'default'} disabled={detail.isFetching || action.isPending || (rejecting && !reason.trim())}
            onClick={() => action.mutate({id, reason: rejecting ? reason.trim() : undefined})}>
            {rejecting ? 'Xác nhận từ chối' : 'Xác nhận duyệt'}
          </Button>
        </DialogFooter>}
      </DialogContent>
    </Dialog>
  </section>;
}
