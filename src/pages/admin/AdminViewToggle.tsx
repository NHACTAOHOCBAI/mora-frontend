import { Grid2X2, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AdminView } from './useAdminView';

export function AdminViewToggle({ view, onChange }: {
  view: AdminView;
  onChange: (view: AdminView) => void;
}) {
  return (
    <div role="group" aria-label="Kiểu hiển thị" className="flex items-center rounded-lg border bg-card p-0.5">
      {(['table', 'grid'] as const).map(mode => {
        const Icon = mode === 'table' ? List : Grid2X2;
        const label = mode === 'table' ? 'Hiển thị dạng bảng' : 'Hiển thị dạng thẻ';
        return (
          <Button key={mode} size="icon-sm" variant={view === mode ? 'secondary' : 'ghost'}
            aria-label={label} title={label} aria-pressed={view === mode} onClick={() => onChange(mode)}>
            <Icon className="size-4" />
          </Button>
        );
      })}
    </div>
  );
}
