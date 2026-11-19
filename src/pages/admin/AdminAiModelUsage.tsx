import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminAiSettings } from '@/features/admin/hooks/useAdminOperations';
import type { AdminAiTokenCounts, AdminAiUsageBreakdown } from '@/features/admin/services/admin-api';

const tokenTypes = [
  { key: 'uncachedInputTokens', label: 'Đầu vào chưa cache', color: '#14b8a6' },
  { key: 'cachedInputTokens', label: 'Đầu vào từ cache', color: '#60a5fa' },
  { key: 'outputTokens', label: 'Đầu ra', color: '#818cf8' },
] as const;

const integerFormat = new Intl.NumberFormat('vi-VN');
const percentFormat = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });
export const formatTokenCount = (value?: number) => value == null ? '—' : integerFormat.format(value);

export function TokenComposition({ counts }: { counts: AdminAiTokenCounts }) {
  const categories = tokenTypes.map(type => ({ ...type, value: counts[type.key] ?? 0 }));
  const slices = categories.filter(category => category.value > 0);
  const sum = slices.reduce((total, category) => total + category.value, 0);
  return (
    <Card className="min-w-0">
      <CardHeader><CardTitle className="type-card-title">Cơ cấu token</CardTitle></CardHeader>
      <CardContent>
        {sum > 0 ? (
          <>
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative size-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart accessibilityLayer={false}>
                    <Pie data={slices} dataKey="value" nameKey="label" innerRadius={48} outerRadius={68}
                      paddingAngle={slices.length > 1 ? 3 : 0} stroke="var(--card)">
                      {slices.map(slice => <Cell key={slice.key} fill={slice.color} />)}
                    </Pie>
                    <Tooltip cursor={false} formatter={value => [`${formatTokenCount(Number(value))} token`]}
                      contentStyle={{ borderColor: 'var(--border)', borderRadius: 8, backgroundColor: 'var(--card)' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="max-w-24 break-all text-center text-base font-semibold leading-tight tabular-nums">
                    {formatTokenCount(counts.totalTokens)}
                  </span>
                  <span className="type-meta text-muted-foreground">tổng token</span>
                </div>
              </div>
              <dl className="grid w-full min-w-0 gap-3 text-sm">
                {categories.map(({ key, label, value, color }) => (
                  <div key={key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <dt className="flex items-center gap-2">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                      {label}
                    </dt>
                    <dd className="flex shrink-0 items-baseline gap-2 tabular-nums">
                      <span className="font-medium">{formatTokenCount(value)}</span>
                      <span className="min-w-12 text-right text-muted-foreground">{percentFormat.format(value / sum)}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className="type-meta mt-2 text-muted-foreground">Token từ cache là một phần của đầu vào.</p>
          </>
        ) : <p className="text-sm text-muted-foreground">Chưa ghi nhận cơ cấu token trong kỳ này.</p>}
      </CardContent>
    </Card>
  );
}

export function ModelTokenUsage({ models }: { models: AdminAiUsageBreakdown[] }) {
  const sortedModels = [...models].sort((a, b) => b.totalTokens - a.totalTokens || a.key.localeCompare(b.key));
  const largestTotal = sortedModels[0]?.totalTokens || 1;
  return (
    <Card className="min-w-0">
      <CardHeader><CardTitle className="type-card-title">Token theo model</CardTitle></CardHeader>
      <CardContent className="min-w-0">
        {sortedModels.length ? (
          <ul className="divide-y">
            {sortedModels.map(model => (
              <li key={model.key} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                  <span className="min-w-0 break-words font-semibold">{model.key}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatTokenCount(model.totalTokens)} token</span>
                </div>
                <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-muted">
                  {tokenTypes.map(({ key, color }) => (
                    <span key={key} style={{ backgroundColor: color, width: `${((model[key] ?? 0) / largestTotal) * 100}%` }} />
                  ))}
                </div>
                <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  {tokenTypes.map(({ key, label, color }) => (
                    <div key={key} className="flex items-baseline gap-1.5">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                      <dt>{label}</dt>
                      <dd className="font-medium tabular-nums text-foreground">{formatTokenCount(model[key])}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Chưa ghi nhận token theo model trong kỳ này.</p>}
      </CardContent>
    </Card>
  );
}

export function ConfiguredModels() {
  const query = useAdminAiSettings();
  const settings = query.data;
  return (
    <Card className="min-w-0">
      <CardHeader><CardTitle className="type-card-title">Model đang cấu hình</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">Đang tải cấu hình model…</p>
        ) : !settings ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-muted-foreground">Không tải được cấu hình model.</p>
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Thử lại</Button>
          </div>
        ) : (
          <>
            <ModelRoles title="Chat" keyConfigured={settings.apiKeyConfigured} roles={[
              ['Trả lời', settings.chatModel],
              ['Phân tích PDF', settings.parserModel],
              ['Embedding', settings.embeddingModel],
            ]} />
            <div className="border-t pt-4">
              <ModelRoles title="Benchmark" keyConfigured={settings.benchmarkApiKeyConfigured} roles={[
                ['Judge', settings.benchmarkJudgeModel],
                ['Embedding judge', settings.benchmarkJudgeEmbeddingModel],
              ]} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ModelRoles({ title, keyConfigured, roles }: {
  title: string; keyConfigured: boolean; roles: [label: string, model: string | null][];
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {!keyConfigured && <p className="type-meta text-muted-foreground">Chưa có API key</p>}
      </div>
      <dl className="space-y-1.5 text-sm">
        {roles.map(([label, model]) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium">{model || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
