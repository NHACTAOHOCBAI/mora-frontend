import type { ColumnDef } from '@tanstack/react-table';
import type { QueryParams } from '@/types/query';
import CrudTable from '@/components/crud_table/crud-table';
import { dateTime } from './admin-utils';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { RefreshCw, MoreHorizontal } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { planName } from '@/features/billing/pdf-limits';
import { labels, upgrades, useUpgradeStats, type Status, type Upgrade } from '@/features/billing/services/upgrades';
import { getErrorMessage } from '@/lib/api-error';

const statuses = Object.keys(labels) as Status[];
const planOptions = { all: 'Tất cả gói', PRO: 'Pro', TEAM: 'Team' };


function StatusBadge({ status }: { status: Status }) {
  return <Badge variant={status === 'PENDING' ? 'secondary' : 'outline'}>{labels[status]}</Badge>;
}
function useRequests({ page = 1, limit = 10, search, status, plan }: QueryParams & { plan?: string }) {
  const filters = { page: page - 1, limit, q: search, status, plan };
  return useQuery({
    queryKey: ['admin-upgrades', 'list', filters],
    queryFn: () => upgrades.list(filters),
    select: result => ({ data: result.items, pagination: { total: result.total } }),
    refetchInterval: 15000,
  });
}

export default function PlanRequestsPage() {
  const [search, setSearch] = useSearchParams();
  const id = Number(search.get('id'));
  const [status, setStatus] = useState<Status | ''>('PENDING');
  const [plan, setPlan] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const stats = useUpgradeStats();
  const detail = useQuery({ queryKey: ['admin-upgrades', 'item', id],
    queryFn: () => upgrades.detail(id), enabled: id > 0 });
  const item = detail.data;
  function close() {
    setSearch({}, { replace: true });
    setReason('');
    setRejecting(false);
  }
  const action = useMutation({
    mutationFn: upgrades.review,
    onSuccess: (_, input) => {
      toast.success(input.reason ? 'Đã từ chối yêu cầu.' : 'Đã duyệt và kích hoạt gói mới.');
      close();
    },
    onError: error => toast.error(getErrorMessage(error)),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin-upgrades'] }),
  });

  const filters = { status: status || undefined, plan: plan || undefined };
  const columns: ColumnDef<Upgrade>[] = [
    { accessorKey: 'id', header: 'ID' },
    { accessorKey: 'name', header: 'Người yêu cầu', meta: { label: 'Người yêu cầu' },
      cell: ({ row }) => <div className="max-w-64 whitespace-normal break-words"><span className="font-medium">{row.original.name}</span><p className="break-all text-xs text-muted-foreground">{row.original.email}</p></div> },
    { accessorKey: 'requestedPlan', header: 'Thay đổi gói', meta: { label: 'Thay đổi gói' },
      cell: ({ row }) => <>{planName[row.original.currentPlan]} → {planName[row.original.requestedPlan]}</> },
    { accessorKey: 'createdAt', header: 'Thời gian gửi', meta: { label: 'Thời gian gửi' },
      cell: ({ row }) => dateTime(row.original.createdAt) },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { id: 'actions', header: 'Thao tác', cell: ({ row }) => <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Thao tác với yêu cầu #${row.original.id}`} className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end"><DropdownMenuItem onClick={() => setSearch({ id: String(row.original.id) })}>{row.original.status === 'PENDING' ? 'Xét duyệt' : 'Xem chi tiết'}</DropdownMenuItem></DropdownMenuContent>
    </DropdownMenu> },
  ];
  return <section className="w-full min-w-0 space-y-4">
    <header>
      <h1 className="type-page-title">Yêu cầu nâng gói</h1>
      <p className="mt-1 text-sm text-muted-foreground">Yêu cầu chờ duyệt được xếp từ cũ đến mới. Gói mới bắt đầu khi bạn xác nhận duyệt.</p>
    </header>
    <CrudTable columns={columns} useQuery={useRequests} extraParams={filters} dependencies={[status, plan]}
      filterPlaceholder="Tìm theo tên hoặc email..." filterElement={<>
        <Select items={{ all: 'Tất cả trạng thái', ...labels }} value={status || 'all'} onValueChange={value => setStatus(value === 'all' ? '' : value as Status)}>
          <SelectTrigger size="sm" aria-label="Lọc theo trạng thái"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Tất cả trạng thái</SelectItem>{statuses.map(s => <SelectItem key={s} value={s}>{labels[s]} · {stats.data?.[s] ?? '—'}</SelectItem>)}</SelectContent>
        </Select>
        <Select items={planOptions} value={plan || 'all'} onValueChange={value => setPlan(value === 'all' ? '' : value ?? '')}>
          <SelectTrigger size="sm" aria-label="Lọc theo gói"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(planOptions).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </>}>
      <Button size="sm" variant="outline" className="h-8" onClick={() => void client.invalidateQueries({ queryKey: ['admin-upgrades'] })}><RefreshCw className="size-4" />Tải lại</Button>
    </CrudTable>
    <Dialog open={id > 0} onOpenChange={open => {if (!open && !action.isPending) close();}}>
      <DialogContent className="max-h-[90dvh] overflow-auto">
        {rejecting && item?.status === 'PENDING' ? <>
          <DialogHeader className="pr-7">
            <DialogTitle>Từ chối nâng gói</DialogTitle>
            <DialogDescription className="break-words">{item.name} · {planName[item.currentPlan]} → {planName[item.requestedPlan]}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="reject-reason" className="text-sm font-medium">Lý do gửi cho thành viên</label>
              {reason.length >= 450 && <span className="text-xs tabular-nums text-muted-foreground">{reason.length}/500</span>}
            </div>
            <Textarea id="reject-reason" autoFocus rows={3} maxLength={500} required
              disabled={action.isPending} value={reason} onChange={e => setReason(e.target.value)} />
          </div>
        </> : <>
        <DialogHeader className="pr-7">
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {item ? `Nâng từ ${planName[item.currentPlan]} lên ${planName[item.requestedPlan]}` : 'Yêu cầu nâng gói'}
            {item && <StatusBadge status={item.status} />}
          </DialogTitle>
          <DialogDescription>{detail.isError ? 'Không thể tải yêu cầu.' : item ? `Yêu cầu #${id} · ${dateTime(item.createdAt)}` : 'Đang tải…'}</DialogDescription>
        </DialogHeader>
        {item && <div className="min-w-0 space-y-4 border-t pt-4 text-sm break-words">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Người yêu cầu</p>
            <p className="font-medium">{item.name}</p>
            <p className="break-all text-muted-foreground">{item.email}</p>
          </div>
          {item.reviewedAt && <p>Đã xử lý · {item.reviewedBy} · {dateTime(item.reviewedAt)}</p>}
          {item.cancelledAt && <p>Hủy lúc {dateTime(item.cancelledAt)}</p>}
          {item.rejectionReason && <p>Lý do từ chối: {item.rejectionReason}</p>}
          {item.status === 'PENDING' && <p className="text-xs text-muted-foreground">Gói và chu kỳ mới bắt đầu ngay khi duyệt.</p>}
        </div>}
        </>}
        {item?.status === 'PENDING' && <DialogFooter>
          <Button variant="outline" disabled={action.isPending} onClick={() => setRejecting(!rejecting)}>{rejecting ? 'Quay lại' : 'Từ chối'}</Button>
          <Button variant={rejecting ? 'destructive' : 'default'} disabled={detail.isFetching || action.isPending || (rejecting && !reason.trim())}
            onClick={() => action.mutate({id, reason: rejecting ? reason.trim() : undefined})}>
            {rejecting ? 'Từ chối' : 'Xác nhận duyệt'}
          </Button>
        </DialogFooter>}
      </DialogContent>
    </Dialog>
  </section>;
}
