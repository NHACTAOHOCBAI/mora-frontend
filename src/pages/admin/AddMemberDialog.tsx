import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { adminApi } from '@/features/admin/services/admin-api';
import { getErrorMessage } from '@/lib/api-error';

export function AddMemberDialog() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get('fullName')).trim();
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    if (!fullName) return setError('Vui lòng nhập họ tên.');
    if (!password.trim() || new TextEncoder().encode(password).length > 72) {
      return setError('Mật khẩu cần có nội dung và tối đa 72 byte.');
    }
    if (password !== form.get('confirmation')) return setError('Mật khẩu xác nhận chưa khớp.');

    setSaving(true);
    setError('');
    try {
      const member = await adminApi.createMember({ fullName, email, password });
      setOpen(false);
      toast.success(`Đã thêm thành viên ${member.fullName}.`);
      void client.invalidateQueries({ queryKey: ['adminUsers'] });
      void client.invalidateQueries({ queryKey: ['adminDashboard'] });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) setOpen(value); }}>
      <Button size="sm" className="h-8 cursor-pointer" onClick={() => { setError(''); setOpen(true); }}>
        <UserPlus aria-hidden="true" /> Thêm thành viên
      </Button>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Thêm thành viên</DialogTitle>
          <DialogDescription>
            Tài khoản mới dùng gói Miễn phí. Thành viên sẽ xác nhận điều khoản khi đăng nhập lần đầu.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <fieldset className="grid gap-4 text-sm font-medium" disabled={saving}>
            <label className="grid gap-2">Họ và tên
              <Input name="fullName" autoComplete="off" required maxLength={100} />
            </label>
            <label className="grid gap-2">Email
              <Input type="email" name="email" autoComplete="off" required maxLength={100} />
            </label>
            <label className="grid gap-2">Mật khẩu ban đầu
              <Input type="password" name="password" autoComplete="new-password" required minLength={6} maxLength={72} placeholder="Tối thiểu 6 ký tự" />
            </label>
            <label className="grid gap-2">Xác nhận mật khẩu
              <Input type="password" name="confirmation" autoComplete="new-password" required maxLength={72} />
            </label>
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Hủy</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Đang thêm…' : 'Thêm thành viên'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
