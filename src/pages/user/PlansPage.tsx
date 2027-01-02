import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { UsageMeter } from '@/features/billing/components/UsageMeter';
import { useEntitlement } from '@/features/billing/hooks/useEntitlement';
import { billingApi, type Plan, type PlanTier } from '@/features/billing/services/billing-api';
import { getErrorMessage } from '@/lib/api-error';
import { toast } from 'sonner';

export function PlansPage() {
  const client = useQueryClient();
  const { data, isError, refetch } = useEntitlement();
  const plans = useQuery({
    queryKey: ['billing-plans'],
    queryFn: billingApi.plans,
    enabled: !!data && !data.unlimited,
  });
  const [selected, setSelected] = useState<Plan | null>(null);
  const change = useMutation({
    mutationFn: (target: PlanTier | null) =>
      target ? billingApi.changePlan(target) : billingApi.cancelScheduledPlan(),
    onSuccess: async (updated, target) => {
      await client.cancelQueries({ queryKey: ['billing-entitlement'] });
      client.setQueryData(['billing-entitlement'], updated);
      void client.invalidateQueries({ queryKey: ['currentUser'] });
      for (const key of ['space', 'spaces', 'dashboard']) void client.invalidateQueries({ queryKey: [key] });
      setSelected(null);
      if (!target) toast.success('Đã hủy lịch hạ gói.');
      else if (updated.scheduledPlan) toast.success('Đã đặt lịch chuyển gói vào kỳ tiếp theo.');
      else toast.success(`Đã kích hoạt gói ${updated.planName}. Bạn có ${updated.maxOwnedSpaces} Space, ${updated.maxDocumentsPerSpace} PDF/Space và ${updated.tokenLimit.toLocaleString('vi-VN')} token AI mỗi tháng.`);
    },
    onError: error => toast.error(getErrorMessage(error)),
  });

  if (data?.unlimited) return (
    <section className="mx-auto max-w-xl space-y-4 p-8">
      <h1 className="type-page-title">Quản trị viên</h1>
      <p>Bạn có thể tạo Space và sử dụng AI không giới hạn.</p>
      <Link className="underline" to="/app">Về Space</Link>
    </section>
  );
  if (isError || plans.isError) return (
    <div className="space-y-4 p-8">
      <p>Không thể tải thông tin gói.</p>
      <Button onClick={() => { void refetch(); void plans.refetch(); }}>Thử lại</Button>
    </div>
  );
  if (!data || !plans.data) return <Loader2 aria-label="Đang tải gói" className="m-auto animate-spin" />;

  const renewal = new Date(data.periodEndsAt).toLocaleDateString('vi-VN');
  const scheduled = plans.data.find(plan => plan.code === data.scheduledPlan);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 p-4 sm:p-6 md:p-8">
      <header className="space-y-2">
        <h1 className="type-page-title">Gói sử dụng</h1>
        <p className="text-sm text-muted-foreground">Các Space bạn sở hữu dùng chung hạn mức AI, bao gồm cả lượt dùng của thành viên.</p>
      </header>
      <section className="space-y-5 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Gói {data.planName}</h2>
          <p className="text-sm text-muted-foreground">Làm mới hạn mức AI ngày {renewal}</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <UsageMeter label="Token AI" used={data.tokensUsed} limit={data.tokenLimit} suffix=" token" />
          <UsageMeter label="Space sở hữu" used={data.ownedSpaces} limit={data.maxOwnedSpaces} suffix=" Space" />
        </div>
        <p className="text-sm text-muted-foreground">{data.maxDocumentsPerSpace} PDF mỗi Space · {data.maxDocumentSizeBytes / 1048576} MB/tệp</p>
        {data.tokensUsed >= data.tokenLimit * 0.8 && (
          <p className="text-sm font-medium" role="status">
            {data.tokensRemaining ? 'Hạn mức AI sắp hết.' : 'Bạn đã hết hạn mức AI.'}
            {data.plan !== 'TEAM' && ' Bạn có thể nâng gói để nhận hạn mức mới ngay.'}
          </p>
        )}
        {scheduled && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            Chuyển sang gói {scheduled.name} ngày {renewal}.
            <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate(null)}>Hủy lịch hạ gói</Button>
          </div>
        )}
        {data.downgradeBlocked && <p role="status">Đã hủy lịch hạ gói vì số Space vượt giới hạn của gói mới. Bạn vẫn đang dùng gói {data.planName}.</p>}
      </section>

      <section className="space-y-4">
        <h2 className="type-section-title">Chọn gói</h2>
        <p className="text-sm text-muted-foreground">Nâng gói có hiệu lực ngay và bắt đầu chu kỳ mới. Hạ gói có hiệu lực từ kỳ sau.</p>
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.data.map(plan => {
            const active = plan.code === data.plan;
            const pending = plan.code === data.scheduledPlan;
            const upgrade = plan.tokenLimit > data.tokenLimit;
            const recommended = plan.code === 'PRO';
            let label = upgrade ? `Mua gói ${plan.name}` : `Chuyển sang ${plan.name}`;
            if (active) label = 'Đang sử dụng';
            if (pending) label = 'Đã đặt lịch';
            return (
              <article key={plan.code} className={`space-y-5 rounded-2xl border bg-card p-5 ${recommended ? 'border-primary' : ''}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-semibold">{plan.name}</h3>
                  {recommended && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Đề xuất</span>}
                </div>
                <div className="space-y-1 text-sm">
                  <p><strong>{plan.tokenLimit.toLocaleString('vi-VN')}</strong> token AI mỗi tháng</p>
                  <p>Sở hữu tối đa {plan.maxOwnedSpaces} Space</p>
                  <p>{plan.maxDocumentsPerSpace} PDF mỗi Space · {plan.maxDocumentSizeBytes / 1048576} MB/tệp</p>
                </div>
                <Button className="w-full" variant={upgrade ? 'default' : 'outline'}
                  disabled={active || pending || change.isPending}
                  onClick={() => setSelected(plan)}>
                  {change.isPending && change.variables === plan.code ? 'Đang cập nhật…' : label}
                </Button>
              </article>
            );
          })}
        </div>
      </section>
      <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chuyển sang gói {selected?.name}?</DialogTitle>
            <DialogDescription>
              {selected && selected.tokenLimit > data.tokenLimit ? "Gói mới có hiệu lực ngay." : <>
              Từ ngày {renewal}, bạn có thể sở hữu tối đa {selected?.maxOwnedSpaces} Space và dùng {selected?.tokenLimit.toLocaleString('vi-VN')} token AI mỗi tháng.
              Nếu số Space vượt giới hạn vào ngày chuyển, bạn sẽ giữ gói hiện tại. Tài liệu cũ vẫn được giữ. Nếu Space đầy hoặc vượt hạn mức mới, bạn cần xóa bớt tài liệu trước khi tải thêm.
              </>}{" "}
              {selected && `Gói ${selected.name} cho phép ${selected.maxOwnedSpaces} Space, ${selected.maxDocumentsPerSpace} PDF mỗi Space và ${selected.maxDocumentSizeBytes / 1048576} MB/tệp.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>Quay lại</Button>
            <Button disabled={change.isPending} onClick={() => selected && change.mutate(selected.code)}>Xác nhận chuyển gói</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
