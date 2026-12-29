import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useAdminAiSettings } from '@/features/admin/hooks/useAdminOperations';
import { adminApi, type AdminAiSettingsUpdate, type AiModelPrice, type AiSettingsValidation } from '@/features/admin/services/admin-api';
import { getErrorMessage } from '@/lib/api-error';
import { AiSettingsHistory } from './AiSettingsHistory';

const modelFields = [
  ['chatModel', 'Model trả lời'],
  ['parserModel', 'Model phân tích PDF'],
  ['embeddingModel', 'Model embedding'],
] as const;
const emptyPrice: AiModelPrice = { inputPerMillionUsd: 0, cachedInputPerMillionUsd: 0, outputPerMillionUsd: 0 };
const historyQueryKey = ['adminAiSettingsHistory'];

export function AdminAiSettingsPage() {
  const query = useAdminAiSettings();
  const queryClient = useQueryClient();
  const [historyPage, setHistoryPage] = useState(0);
  const history = useQuery({
    queryKey: [...historyQueryKey, historyPage],
    queryFn: () => adminApi.getAiSettingsHistory(historyPage),
  });
  const [draft, setForm] = useState<AdminAiSettingsUpdate | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<AiSettingsValidation | null>(null);
  if (query.isError) return <div role="alert" className="p-4 text-sm">Không tải được cấu hình AI. <Button variant="outline" onClick={() => void query.refetch()}>Thử lại</Button></div>;
  if (!query.data) return <div className="p-6 text-sm text-muted-foreground">Đang tải cấu hình AI...</div>;
  const currentSettings = query.data;
  const form = draft ?? {
    chatModel: currentSettings.chatModel,
    parserModel: currentSettings.parserModel,
    embeddingModel: currentSettings.embeddingModel,
    vndPerUsd: currentSettings.vndPerUsd,
    pricingVersion: currentSettings.pricingVersion,
    modelPrices: currentSettings.modelPrices,
  };
  const setPrice = (model: string, field: keyof AiModelPrice, value: number) => setForm(previous => {
    const current = previous ?? form;
    return { ...current, modelPrices: { ...current.modelPrices, [model]: { ...current.modelPrices[model], [field]: value } } };
  });
  const models = Object.keys(form.modelPrices);
  const modelsValid = modelFields.every(([field]) => models.includes(form[field]));
  const updateModel = (oldName: string, newName: string | null) => setForm(previous => {
    const current = previous ?? form;
    const next = { ...current, modelPrices: { ...current.modelPrices } };
    if (newName) next.modelPrices[newName] = current.modelPrices[oldName];
    delete next.modelPrices[oldName];
    for (const [field] of modelFields) {
      if (next[field] === oldName) next[field] = newName ?? '';
    }
    return next;
  });
  const addPrice = () => {
    let index = models.length + 1;
    while (models.includes(`new-model-${index}`)) index++;
    setForm({ ...form, modelPrices: { ...form.modelPrices, [`new-model-${index}`]: emptyPrice } });
  };
  const renamePrice = (model: string, input: HTMLInputElement) => {
    const name = input.value.trim();
    input.value = model;
    if (name === model) return;
    if (!name || models.includes(name)) {
      toast.error(name ? 'Tên model đã tồn tại.' : 'Tên model không được để trống.');
      return;
    }
    updateModel(model, name);
  };
  const save = async () => {
    setSaving(true);
    try {
      const saved = await adminApi.updateAiSettings({ ...form, apiKey: apiKey || undefined });
      setApiKey('');
      setForm(null);
      queryClient.setQueryData(['adminAiSettings'], saved);
      setHistoryPage(0);
      void queryClient.invalidateQueries({ queryKey: historyQueryKey });
      toast.success('Đã áp dụng cấu hình AI cho request mới.');
      setValidation(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  const validateConfiguration = async () => {
    setValidating(true);
    try {
      const result = await adminApi.validateAiSettings();
      setValidation(result);
      if (result.valid) toast.success('OpenAI đã chấp nhận API key và các model đã cấu hình.');
      else toast.error('Cấu hình AI chưa dùng được. Xem chi tiết bên dưới.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setValidating(false);
    }
  };
  const historyPanel = (
    <AiSettingsHistory result={history.data} loading={history.isPending} failed={history.isError}
      onRetry={() => void history.refetch()} onPageChange={setHistoryPage} />
  );
  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="type-page-title">Cài đặt AI</h1>
          <p className="mt-1 text-sm text-muted-foreground">Thay đổi có hiệu lực với yêu cầu mới.</p>
        </div>
        <Sheet>
          <SheetTrigger render={<Button variant="outline" className="xl:hidden" />}>Lịch sử thay đổi</SheetTrigger>
          <SheetContent className="w-full max-w-full h-dvh [overflow-wrap:anywhere] gap-0 sm:max-w-md">
            <SheetHeader className="pr-12"><SheetTitle>Lịch sử thay đổi</SheetTitle></SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{historyPanel}</div>
          </SheetContent>
        </Sheet>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Chat</CardTitle>
              <CardDescription>Hỏi đáp, xử lý PDF và tính năng ôn tập.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Field label="OpenAI API key" type="password" value={apiKey} onChange={setApiKey}
                placeholder={currentSettings?.apiKeyConfigured ? 'Để trống để giữ key hiện tại' : 'Nhập API key cho Chat'} />
              {currentSettings?.apiKeyConfigured && <p className="-mt-2 text-xs text-muted-foreground">Đã cấu hình · {currentSettings.keyFingerprint ?? '—'}</p>}
              {modelFields.map(([field, label]) => {
                const selected = models.includes(form[field]) ? form[field] : null;
                return (
                  <div key={field} className="grid min-w-0 gap-1.5 text-sm font-medium">
                    <label htmlFor={field}>{label}</label>
                    <Select value={selected} disabled={!models.length}
                      onValueChange={value => setForm({ ...form, [field]: value ?? '' })}>
                      <SelectTrigger id={field} size="sm" className="w-full min-w-0 max-w-full font-normal md:w-fit md:min-w-40" aria-invalid={!selected}>
                        <SelectValue placeholder="Chọn model" />
                      </SelectTrigger>
                      <SelectContent align="start" alignItemWithTrigger={false} className="w-max min-w-(--anchor-width) max-w-(--available-width)">
                        {models.map(model => <SelectItem key={model} value={model}>{model}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
              {!modelsValid && (
                <p role="alert" className="text-sm text-destructive">
                  {models.length ? 'Chọn lại các model còn thiếu trước khi lưu.' : 'Thêm model vào bảng giá bên dưới để bắt đầu chọn.'}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Tỷ giá và phiên bản giá</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Tỷ giá VND / USD" type="number" value={form.vndPerUsd} onChange={value => setForm({ ...form, vndPerUsd: Number(value) })} />
              <Field label="Phiên bản giá" value={form.pricingVersion} onChange={value => setForm({ ...form, pricingVersion: value })} />
            </CardContent>
          </Card>

          <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Bảng giá model</CardTitle><CardDescription>USD trên 1 triệu token.</CardDescription></div><Button size="sm" variant="outline" onClick={addPrice}><Plus className="size-4" />Thêm model</Button></div></CardHeader><CardContent className="space-y-3">{Object.entries(form.modelPrices).map(([model, price]) => <div key={model} className="grid gap-2 rounded-lg border p-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end"><Input defaultValue={model} aria-label="Tên model" onBlur={e => renamePrice(model, e.currentTarget)} /><PriceInput label="Input" value={price.inputPerMillionUsd} onChange={value => setPrice(model, 'inputPerMillionUsd', value)} /><PriceInput label="Cached input" value={price.cachedInputPerMillionUsd} onChange={value => setPrice(model, 'cachedInputPerMillionUsd', value)} /><PriceInput label="Output" value={price.outputPerMillionUsd} onChange={value => setPrice(model, 'outputPerMillionUsd', value)} /><Button size="icon" variant="ghost" className="text-destructive" onClick={() => updateModel(model, null)} aria-label={`Xóa ${model}`}><Trash2 className="size-4" /></Button></div>)}</CardContent></Card>
          <div className="flex flex-wrap items-center justify-end gap-3 max-md:[&_button]:w-full max-md:pb-6">
            <div className="mr-auto min-h-8 text-xs">
              {validation?.valid ? (
                <div role="status" className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-foreground">
                  <CheckCircle2 className="size-3.5 text-muted-foreground" />
                  <span className="font-medium">OpenAI đã xác thực</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{validation.checks.filter(check => check.valid).map(check => check.name).join(' và ')}</span>
                </div>
              ) : validation ? (
                <div role="alert" className="max-w-xl rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-foreground">
                  <div className="flex items-center gap-2 font-medium"><AlertCircle className="size-4 shrink-0 text-destructive" />Không thể xác thực cấu hình</div>
                  <p className="mt-1 pl-6 text-xs leading-5 text-muted-foreground">{validation.checks.filter(check => !check.valid).map(check => `${check.name}: ${check.message}`).join(' ')}</p>
                </div>
              ) : <p className="pt-1 text-muted-foreground">Lưu cấu hình trước, rồi kiểm tra key và quyền truy cập model.</p>}
            </div>
            <Button variant="outline" onClick={validateConfiguration} disabled={saving || validating}>{validating ? <><Loader2 className="size-4 animate-spin" />Đang kiểm tra...</> : 'Kiểm tra cấu hình'}</Button>
            <Button onClick={save} disabled={saving || validating || !modelsValid}>{saving ? 'Đang lưu...' : <><Save className="size-4" />Lưu và áp dụng</>}</Button>
          </div>
        </div>
        <aside className="hidden xl:block" aria-label="Lịch sử thay đổi">
          <Card>
            <CardHeader><CardTitle>Lịch sử thay đổi</CardTitle></CardHeader>
            <CardContent>{historyPanel}</CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string | number; onChange: (value: string) => void; type?: string; placeholder?: string }) { return <label className="grid gap-1.5 text-sm font-medium"><span>{label}</span><Input type={type} placeholder={placeholder} autoComplete={type === 'password' ? 'new-password' : undefined} value={value} onChange={e => onChange(e.target.value)} /></label>; }
function PriceInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { return <label className="grid gap-1 text-xs text-muted-foreground"><span>{label}</span><Input min="0" step="0.001" type="number" value={value} onChange={e => onChange(Number(e.target.value))} /></label>; }
