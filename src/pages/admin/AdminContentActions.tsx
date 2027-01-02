import { pdfCount } from '@/features/billing/pdf-limits';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, MoreHorizontal, RotateCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/services/api-client';
import { getErrorMessage } from '@/lib/api-error';
import type { AdminSpaceSummary, AdminDocumentSummary } from '@/features/admin/services/admin-api';

type Kind = 'spaces' | 'documents';
type Content = AdminSpaceSummary | AdminDocumentSummary;

export function AdminContentActions({ item }: { item: Content }) {
  const isSpace = 'memberCount' in item;
  const kind: Kind = isSpace ? 'spaces' : 'documents';
  const [trashOpen, setTrashOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  function openTrash() {
    setMessage('');
    setTrashOpen(true);
  }
  async function submit(operation: 'trash' | 'retry') {
    if (busy) return;
    setBusy(true);
    try {
      if (operation === 'retry') await apiClient.post(`/documents/${item.id}/retry`);
      else await apiClient.post(`/admin/content/${kind}/${item.id}/trash`, { message: message.trim() });
      setTrashOpen(false);
      toast.success(operation === 'trash' ? 'Đã chuyển vào thùng rác.' : 'Đã yêu cầu xử lý lại PDF.');
      void client.invalidateQueries();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger disabled={busy} aria-label={`Thao tác với ${item.name}`} className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem render={<Link to={`/admin/${kind}/${item.id}`} />}><Eye />Xem chi tiết</DropdownMenuItem>
        {!isSpace && item.status === 'FAILED' && item.contentType?.toLowerCase() === 'application/pdf' && <DropdownMenuItem onClick={() => void submit('retry')}><RotateCw />Thử xử lý lại</DropdownMenuItem>}
        <DropdownMenuItem variant="destructive" onClick={openTrash}><Trash2 />Chuyển vào thùng rác</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Dialog open={trashOpen} onOpenChange={value => { if (!value && !busy) setTrashOpen(false); }}>
      <DialogContent><DialogHeader>
        <DialogTitle>Chuyển vào thùng rác?</DialogTitle>
        <DialogDescription>{item.name}{isSpace && ` · ${item.memberCount} thành viên · ${pdfCount(item)} tài liệu`}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{isSpace ? 'Chủ sở hữu và các thành viên' : item.uploadedById ? item.uploadedByName : 'Chủ sở hữu không gian'} sẽ nhận thông báo kèm lý do khóa.</p>
      <label className="grid gap-2 text-sm">Lý do khóa
        <Textarea value={message} maxLength={1000} onChange={e => setMessage(e.target.value)} />
      </label>
      <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setTrashOpen(false)}>Hủy</Button>
        <Button variant="destructive" disabled={busy || !message.trim()} onClick={() => void submit('trash')}>
          {busy ? 'Đang xử lý…' : 'Chuyển vào thùng rác'}
        </Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

export function AdminTrash({ kind }: { kind: Kind }) {
  const [open, setOpen] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['adminTrash', kind], enabled: open, queryFn: async () =>
    (await apiClient.get<{ result: { id: number; name: string }[] }>(`/admin/content/${kind}/trash`)).data.result });
  async function restore(id: number) {
    setRestoring(id);
    try {
      await apiClient.post(`/admin/content/${kind}/${id}/restore`);
      toast.success('Đã khôi phục.');
      await client.invalidateQueries();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setRestoring(null); }
  }
  return <>
    <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Trash2 className="size-4" />Thùng rác</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>Thùng rác</DialogTitle><DialogDescription>{kind === 'spaces' ? 'Khôi phục không gian cùng nội dung bên trong.' : 'Khôi phục tài liệu về không gian ban đầu.'}</DialogDescription></DialogHeader>
      <div className="max-h-80 overflow-y-auto">{query.isPending ? 'Đang tải…' : query.isError ? getErrorMessage(query.error) : !query.data.length ? 'Thùng rác trống.' : query.data.map(item =>
        <div key={item.id} className="flex items-center justify-between gap-3 border-b py-2"><span className="break-all">{item.name}</span><Button size="sm" variant="outline" disabled={restoring !== null} onClick={() => void restore(item.id)}>Khôi phục</Button></div>
      )}</div>
    </DialogContent></Dialog>
  </>;
}
