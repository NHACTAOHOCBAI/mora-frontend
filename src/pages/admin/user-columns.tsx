import { planName } from '@/features/billing/pdf-limits';
import type { ColumnDef } from "@tanstack/react-table";
import { AdminUserActions } from './AdminUserActions';
import { DataTableColumnHeader } from "@/components/table/data-table-column-header";
import { Checkbox } from "@/components/ui/checkbox";
import type { UserResponse } from "@/features/auth/types";
import { Link } from "react-router-dom";

export const userColumns = (
    onEdit: (user: UserResponse) => void,
    onStatus: (id: number, active: boolean) => Promise<void>,
    onImpersonate: (id: number) => void
): ColumnDef<UserResponse>[] => [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={table.getIsAllPageRowsSelected()}
                indeterminate={
                    table.getIsSomePageRowsSelected() &&
                    !table.getIsAllPageRowsSelected()
                }
                onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                aria-label="Chọn tất cả"
                className="translate-y-[2px]"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Chọn dòng"
                className="translate-y-[2px]"
            />
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "planTier",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Gói" />,
        cell: ({ row }) => <span className="inline-flex rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-xs font-semibold text-primary">{row.original.role === 'ROLE_ADMIN' ? 'Không giới hạn' : planName[row.original.planTier ?? 'FREE']}</span>,
    },
    {
        accessorKey: "id",
        header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
        cell: ({ row }) => <Link to={`/admin/users/${row.original.id}`} className="font-medium text-muted-foreground hover:underline">{row.original.id}</Link>,
    },
    {
        accessorKey: "fullName",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Họ và tên" />,
    },
    {
        accessorKey: "email",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.email}</span>,
    },
    {
        accessorKey: "role",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Vai trò" />,
        cell: ({ row }) => {
            const role = row.original.role;
            return (
                <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        role === 'ROLE_ADMIN'
                            ? 'bg-foreground text-background border-foreground'
                            : 'bg-muted text-foreground border-border'
                    }`}
                >
                    {role === 'ROLE_ADMIN' ? 'Admin' : 'User'}
                </span>
            );
        },
    },
    {
        accessorKey: "active",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Trạng thái" />,
        cell: ({ row }) => {
            const active = row.original.active;
            return (
                <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        active
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-destructive/10 text-destructive border border-destructive/20'
                    }`}
                >
                    <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-destructive'}`} />
                    {active ? 'Hoạt động' : 'Bị khóa'}
                </span>
            );
        },
    },
    {
        id: "actions",
        header: () => <div className="text-right pr-4">Thao tác</div>,
        cell: ({ row }) => <AdminUserActions key={row.original.id} user={row.original} onEdit={onEdit} onStatus={onStatus} onImpersonate={onImpersonate} />,
    },
];
