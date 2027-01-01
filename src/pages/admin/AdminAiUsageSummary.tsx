import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Coins, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiClient } from '@/services/api-client';
import { formatTokenCount } from './format-token-count';

const ranges = { '7': '7 ngày', '30': '30 ngày', all: 'Toàn bộ' };
const vnd = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

type Summary = { totalTokens: number; totalCostVnd: number; applicable: boolean };
type Props = { kind: 'users' | 'spaces'; id: number };

export function AdminAiUsageSummary({ kind, id }: Props) {
  const [range, setRange] = useState('30');
  const { data, isError, refetch } = useQuery({
    queryKey: ['adminAiUsage', kind, id, range],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get<{ result: Summary }>(`/admin/${kind}/${id}/ai-usage`, {
        params: { range }, signal,
      });
      return response.data.result;
    },
  });

  const metrics = [
    { label: 'Token đã sử dụng', icon: Hash, value: formatTokenCount(data?.totalTokens) },
    { label: 'Chi phí AI ước tính', icon: Coins, value: data && `${vnd.format(data.totalCostVnd)} ₫` },
  ];
  return (
    <section className="space-y-3" aria-label="Mức sử dụng AI">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Mức sử dụng AI</h2>
        <div role="group" aria-label="Khoảng thời gian" className="flex rounded-lg bg-muted p-1">
          {Object.entries(ranges).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)}
              className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm">
              {label}
            </button>
          ))}
        </div>
      </div>
      {isError ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          Không tải được mức sử dụng AI.
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2" aria-live="polite">
          {metrics.map(({ label, icon: Icon, value }) => (
            <div key={label} className="min-w-0 rounded-xl border bg-card p-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" />{label}</div>
              {data ? (
                <p className="mt-2 break-words text-2xl font-semibold tabular-nums">{data.applicable ? value : 'Không áp dụng'}</p>
              ) : <Skeleton className="mt-2 h-8 w-36" />}
            </div>
          ))}
        </div>
      )}
      {kind === 'users' && data?.applicable && (
        <p className="type-meta text-muted-foreground">Tính theo hạn mức của chủ không gian, bao gồm lượt dùng của các thành viên khác.</p>
      )}
    </section>
  );
}
