import { planName } from '@/features/billing/pdf-limits';
import { dateTime, labels, upgrades } from '@/features/billing/services/upgrades';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Loader2 } from 'lucide-react';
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
  const history = useQuery({
    queryKey: ['upgrade-history'], queryFn: upgrades.mine, enabled: !!data && !data.unlimited,
    refetchInterval: data?.pendingUpgrade ? 15000 : false,
  });
  const request = useMutation({
    mutationFn: (target: PlanTier | number) => typeof target === 'number' ? upgrades.cancel(target) : upgrades.submit(target),
    onSuccess: (_, target) => {
      setSelected(null);
      toast.success(typeof target === 'number' ? 'Đã hủy yêu cầu.' : 'Đã gửi yêu cầu nâng gói.');
    },
    onError: error => toast.error(getErrorMessage(error)),
    onSettled: async () => {
      await Promise.all([refetch(), history.refetch()]);
    },
  });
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

  const upgrading = !!selected && selected.tokenLimit > data.tokenLimit;
  const waiting = data.pendingUpgrade;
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
            {data.plan !== 'TEAM' && ' Hạn mức mới áp dụng sau khi yêu cầu nâng gói được duyệt.'}
          </p>
        )}
        {waiting && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Nâng lên {planName[waiting.requestedPlan]}</span>
              <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-xs font-medium text-amber-900 dark:text-amber-200">Chờ duyệt</span>
            </div>
            <p className="text-xs text-muted-foreground">Đã gửi <time dateTime={waiting.createdAt} title={dateTime(waiting.createdAt)}>{new Date(waiting.createdAt).toLocaleDateString('vi-VN')}</time></p>
          </div>
          <Button variant="outline" disabled={request.isPending} onClick={() => request.mutate(waiting.id)}>Hủy yêu cầu</Button>
        </div>}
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
        <p className="text-sm text-muted-foreground">Chu kỳ mới bắt đầu khi quản trị viên duyệt yêu cầu nâng gói. Hạ gói có hiệu lực từ kỳ sau. {scheduled && "Hủy lịch hạ gói trước khi gửi yêu cầu nâng gói."}</p>
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.data.map(plan => {
            const active = plan.code === data.plan;
            const pending = plan.code === data.scheduledPlan;
            const upgrade = plan.tokenLimit > data.tokenLimit;
            const recommended = plan.code === 'PRO';
            let label = upgrade ? `Yêu cầu nâng lên ${plan.name}` : `Chuyển sang ${plan.name}`;
            if (waiting?.requestedPlan === plan.code) label = 'Chờ duyệt';
            if (active) label = 'Đang sử dụng';
            if (pending) label = 'Đã đặt lịch';
            return (
              <article key={plan.code} className={`flex min-w-0 flex-col gap-5 rounded-2xl border bg-card p-5 ${recommended ? 'border-primary' : ''}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-semibold">{plan.name}</h3>
                  {recommended && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">Đề xuất</span>}
                </div>
                <p className="space-y-1">
                  <strong className="block text-[32px] leading-tight font-semibold tracking-tight tabular-nums">{plan.tokenLimit.toLocaleString('vi-VN')}</strong>
                  <span className="block text-sm text-muted-foreground">token AI mỗi tháng</span>
                </p>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 border-t pt-4 text-sm">
                  <dt className="text-muted-foreground">Số Space tối đa</dt>
                  <dd className="text-right font-medium tabular-nums">{plan.maxOwnedSpaces}</dd>
                  <dt className="text-muted-foreground">PDF mỗi Space</dt>
                  <dd className="text-right font-medium tabular-nums">{plan.maxDocumentsPerSpace}</dd>
                  <dt className="text-muted-foreground">Dung lượng mỗi tệp</dt>
                  <dd className="text-right font-medium tabular-nums">{plan.maxDocumentSizeBytes / 1048576} MB</dd>
                </dl>
                <Button className="mt-auto w-full" variant={upgrade ? 'default' : 'outline'}
                  disabled={active || pending || !!waiting || (upgrade && !!scheduled) || request.isPending || change.isPending}
                  onClick={() => setSelected(plan)}>
                  {change.isPending && change.variables === plan.code ? 'Đang cập nhật…' : label}
                </Button>
              </article>
            );
          })}
        </div>
      </section>
      {history.isError && <Button variant="outline" onClick={() => void history.refetch()}>Tải lại lịch sử yêu cầu</Button>}
      {!!history.data?.items.length && <section className="space-y-3">
        <h2 className="type-section-title">Yêu cầu nâng gói gần đây</h2>
        <div className="divide-y rounded-xl border bg-card px-4">
          {history.data.items.map(item => <div key={item.id} className="space-y-1 py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <strong className="inline-flex items-center gap-1.5">
                {planName[item.currentPlan]}
                <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                <span className="sr-only">lên</span>
                {planName[item.requestedPlan]}
              </strong>
              <span>{labels[item.status]}</span>
            </div>
            <p className="text-xs text-muted-foreground">{dateTime(item.createdAt)}</p>
            {item.rejectionReason && <p className="break-words">Lý do từ chối: {item.rejectionReason}</p>}
          </div>)}
        </div>
      </section>}
      <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{upgrading ? "Yêu cầu nâng lên" : "Chuyển sang gói"} {selected?.name}?</DialogTitle>
            <DialogDescription>
              {upgrading ? `Gói hiện tại: ${data.planName}. Chu kỳ mới bắt đầu khi quản trị viên duyệt yêu cầu.` :
                <>Dự kiến áp dụng từ <strong className="font-medium text-foreground">{renewal}</strong>.</>}
            </DialogDescription>
          </DialogHeader>
          {selected && <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-xl bg-muted/50 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">Token AI mỗi tháng</dt>
            <dd className="text-right font-semibold tabular-nums">{selected.tokenLimit.toLocaleString('vi-VN')}</dd>
            <dt className="text-muted-foreground">Số Space tối đa</dt>
            <dd className="text-right font-medium">{selected.maxOwnedSpaces}</dd>
            <dt className="text-muted-foreground">PDF mỗi Space</dt>
            <dd className="text-right font-medium">{selected.maxDocumentsPerSpace}</dd>
            <dt className="text-muted-foreground">Dung lượng mỗi tệp</dt>
            <dd className="text-right font-medium">{selected.maxDocumentSizeBytes / 1048576} MB</dd>
          </dl>}
          {selected && !upgrading && <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed marker:text-muted-foreground">
            <li>Nếu còn hơn {selected.maxOwnedSpaces} Space vào ngày chuyển, bạn sẽ tiếp tục dùng gói {data.planName}.</li>
            <li>Tài liệu cũ được giữ nguyên. Khi Space đã đầy, hãy xóa bớt PDF trước khi tải thêm.</li>
          </ul>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>Quay lại</Button>
            <Button disabled={change.isPending || request.isPending} onClick={() => selected && (upgrading ? request.mutate(selected.code) : change.mutate(selected.code))}>{upgrading ? "Gửi yêu cầu" : "Xác nhận chuyển gói"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
