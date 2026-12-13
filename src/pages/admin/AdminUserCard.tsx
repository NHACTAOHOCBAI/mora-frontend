import { MoreHorizontal, Edit, Trash2, LogIn } from "lucide-react";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserResponse } from "@/features/auth/types";
import { Link } from "react-router-dom";
import { Popconfirm } from "@/components/ui/popconfirm";
import { Button } from "@/components/ui/button";

type UserActions = {
    user: UserResponse;
    onEdit: (user: UserResponse) => void;
    onDelete: (id: number) => Promise<void>;
    onImpersonate: (id: number) => void;
};

export function AdminUserActions({ user, onEdit, onDelete, onImpersonate }: UserActions) {
    return (
        <div className="flex justify-end gap-1 md:pr-4">
            <DropdownMenu>
                <DropdownMenuTrigger className="h-8 w-8 p-0 cursor-pointer hover:bg-muted inline-flex items-center justify-center rounded-lg border border-transparent transition-colors">
                    <span className="sr-only">Mở menu</span>
                    <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)] bg-card border border-border">
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Tác vụ thành viên</DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator className="bg-border" />

                    {/* Edit Action */}
                    <DropdownMenuItem
                        onClick={() => onEdit(user)}
                        className="cursor-pointer max-md:min-h-11 whitespace-normal"
                    >
                        <Edit className="w-4 h-4 mr-2" />
                        <span>Chỉnh sửa</span>
                    </DropdownMenuItem>

                    {/* Impersonate Action */}
                    <DropdownMenuItem
                        onClick={() => onImpersonate(user.id)}
                        className="cursor-pointer max-md:min-h-11 whitespace-normal"
                    >
                        <LogIn className="w-4 h-4 mr-2" />
                        <span>Đăng nhập dưới tư cách người này</span>
                    </DropdownMenuItem>

                </DropdownMenuContent>
            </DropdownMenu>
            <Popconfirm
                title="Xóa thành viên?"
                description="Tài khoản cùng toàn bộ Space, tài liệu và lịch sử chat liên quan sẽ bị xóa vĩnh viễn."
                confirmLabel="Xóa thành viên"
                onConfirm={() => onDelete(user.id)}
                trigger={<Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`Xóa thành viên ${user.fullName}`}><Trash2 className="size-4" /></Button>}
            />
        </div>
    );
}

export function AdminUserCard({ user, ...actions }: UserActions) {
    return (
        <article className="min-w-0 rounded-xl border bg-card p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
                <Link to={`/admin/users/${user.id}`} className="min-w-0 py-1 font-medium hover:underline">
                    <span className="line-clamp-2">{user.fullName || user.email}</span>
                    <span className="line-clamp-2 font-normal text-muted-foreground">{user.email}</span>
                </Link>
                <AdminUserActions user={user} {...actions} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-muted px-2 py-1">{user.role === 'ROLE_ADMIN' ? 'Admin' : 'User'}</span>
                <span className="rounded-full border px-2 py-1">{user.planTier ?? 'FREE'}</span>
                <span className={user.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}>
                    {user.active ? 'Hoạt động' : 'Bị khóa'}
                </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t text-xs">
                <span className="text-muted-foreground">ID #{user.id}</span>
                <Link className="inline-flex min-h-11 items-center hover:underline" to={`/admin/users/${user.id}`}>Xem chi tiết →</Link>
            </div>
        </article>
    );
}
