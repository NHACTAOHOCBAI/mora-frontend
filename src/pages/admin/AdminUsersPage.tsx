import React, { useState } from 'react';
import { setSessionToken } from '@/features/auth/session';
import { useAdminUsers, useAdminUsersQuery } from '@/features/admin/hooks/useAdminUsers';
import { adminApi } from '@/features/admin/services/admin-api';
import { Button } from '@/components/ui/button';
import { AddMemberDialog } from './AddMemberDialog';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/api-error';
import CrudTable from '@/components/crud_table/crud-table';
import { userColumns } from './user-columns';
import type { UserResponse, Role } from '@/features/auth/types';
import { useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { PlanTier } from '@/features/billing/services/billing-api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const planLabels = {
  "FREE": "Miễn phí · 2 Space · 300 nghìn token",
  "PRO": "Pro · 10 Space · 3 triệu token",
  "TEAM": "Team · 25 Space · 12 triệu token"
};

const roleLabels = {
  "ROLE_USER": "Thành viên",
  "ROLE_ADMIN": "Quản trị viên"
};

const statusLabels = {
  "true": "Hoạt động",
  "false": "Khóa tài khoản"
};

export const AdminUsersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { updateUser, deleteUser } = useAdminUsers();
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Edit Dialog States
  const [userToEdit, setUserToEdit] = useState<UserResponse | null>(null);
  const [editActive, setEditActive] = useState<boolean>(true);
  const [editRole, setEditRole] = useState<Role>('ROLE_USER');
  const [editPlan, setEditPlan] = useState<PlanTier>('FREE');
  const planMutation = useMutation({ mutationFn: ({ id, plan }: { id: number; plan: PlanTier }) => adminApi.updateUserPlan(id, plan), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adminUsers'] }) });


  const handleEditClick = (user: UserResponse) => {
    setUserToEdit(user);
    setEditActive(user.active);
    setEditRole(user.role);
    setEditPlan(user.planTier ?? 'FREE');
  };

  const handleSaveEdit = async () => {
    if (!userToEdit) return;
    try {
      await updateUser({
        id: userToEdit.id,
        data: {
          active: editActive,
          role: editRole,
        },
      });
      if (editRole !== "ROLE_ADMIN" && editPlan !== (userToEdit.planTier ?? 'FREE')) await planMutation.mutateAsync({ id: userToEdit.id, plan: editPlan });
      toast.success('Cập nhật thông tin thành viên thành công!');
      setUserToEdit(null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteConfirm = async (userId: number) => {
    await deleteUser(userId);
    toast.success('Xóa thành viên thành công!');
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
    toast.success('Đã tải lại danh sách!');
  };

  const handleImpersonate = async (id: number) => {
    try {
      const response = await adminApi.impersonateUser(id);
      const currentToken = localStorage.getItem('token');
      if (currentToken) {
        localStorage.setItem('originalToken', currentToken);
      }
      setSessionToken(response.token);
      toast.success('Đăng nhập thành công với quyền người dùng!');
      window.location.assign('/');
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4 w-full">
      <h1 className="type-page-title">Quản lý thành viên</h1>

      <CrudTable<UserResponse>
        columns={userColumns(handleEditClick, handleDeleteConfirm, handleImpersonate)}
        useQuery={useAdminUsersQuery}
        filterPlaceholder="Tìm theo họ tên hoặc email..."
        showSort
        dependencies={[roleFilter, statusFilter]}
        extraParams={{
          role: roleFilter === 'all' ? undefined : roleFilter,
          active: statusFilter === 'all' ? undefined : statusFilter === 'true',
        }}
        filterElement={<>
          <Select value={roleFilter} onValueChange={value => setRoleFilter(value ?? 'all')} items={{ all: 'Tất cả vai trò', ...roleLabels }}>
            <SelectTrigger size="sm" aria-label="Lọc theo vai trò"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả vai trò</SelectItem>
              {Object.entries(roleLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={value => setStatusFilter(value ?? 'all')} items={{ all: 'Tất cả trạng thái', true: 'Hoạt động', false: 'Bị khóa' }}>
            <SelectTrigger size="sm" aria-label="Lọc theo trạng thái"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="true">Hoạt động</SelectItem>
              <SelectItem value="false">Bị khóa</SelectItem>
            </SelectContent>
          </Select>
        </>}
      >
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" className="h-8 cursor-pointer" onClick={handleRefresh}>
            <RefreshCw className="size-4" />
            Tải lại<span className="hidden md:inline"> dữ liệu</span>
          </Button>
          <AddMemberDialog />
        </div>
      </CrudTable>

      {/* Edit User Dialog */}
      <Dialog open={userToEdit !== null} onOpenChange={(open) => !open && setUserToEdit(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto [overflow-wrap:anywhere] max-md:[&_button]:min-h-11 sm:max-w-[450px] border border-border/80 bg-card rounded-xl">
          <DialogHeader>
            <DialogTitle className="type-card-title">Chỉnh sửa thành viên</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Thay đổi vai trò và trạng thái hoạt động của tài khoản người dùng.
            </DialogDescription>
          </DialogHeader>

          {userToEdit && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground">Tài khoản</label>
                <div className="text-sm font-semibold p-2.5 bg-muted/40 border border-border/60 rounded-md">
                  {userToEdit.email} ({userToEdit.fullName})
                </div>
              </div>

              {editRole !== 'ROLE_ADMIN' && <div className="space-y-2">
                <label htmlFor="member-plan" className="text-xs font-semibold text-muted-foreground">Gói sử dụng</label>
                <Select items={planLabels} value={editPlan} onValueChange={value => { if (value) setEditPlan(value as PlanTier); }}>
                  <SelectTrigger id="member-plan" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(planLabels).map(([value, title]) => (
                      <SelectItem key={value} value={value}>{title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="type-meta text-muted-foreground">Nâng gói có hiệu lực ngay; hạ gói áp dụng ở chu kỳ tiếp theo.</p>
              </div>}

              <div className="space-y-2">
                <label htmlFor="member-role" className="text-xs font-semibold text-muted-foreground">Vai trò thành viên</label>
                <Select items={roleLabels} value={editRole} onValueChange={value => { if (value) setEditRole(value as Role); }}>
                  <SelectTrigger id="member-role" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(roleLabels).map(([value, title]) => (
                      <SelectItem key={value} value={value}>{title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label htmlFor="member-status" className="text-xs font-semibold text-muted-foreground">Trạng thái hoạt động</label>
                <Select items={statusLabels} value={String(editActive)} onValueChange={value => { if (value) setEditActive(value === "true"); }}>
                  <SelectTrigger id="member-status" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(statusLabels).map(([value, title]) => (
                      <SelectItem key={value} value={value}>{title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setUserToEdit(null)} className="cursor-pointer border-border/80">
              Hủy bỏ
            </Button>
            <Button disabled={planMutation.isPending} onClick={handleSaveEdit} className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90">
              Lưu thay đổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
};
