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
import { Popconfirm } from "@/components/ui/popconfirm";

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

                    <DropdownMenuSeparator className="bg-border" />
                    <Popconfirm
                        title="Xóa thành viên?"
                        description="Tài khoản cùng toàn bộ Space, tài liệu và lịch sử chat liên quan sẽ bị xóa vĩnh viễn."
                        confirmLabel="Xóa thành viên"
                        onConfirm={() => onDelete(user.id)}
                        trigger={
                            <DropdownMenuItem
                                variant="destructive"
                                closeOnClick={false}
                                className="cursor-pointer max-md:min-h-11"
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                <span>Xóa thành viên</span>
                            </DropdownMenuItem>
                        }
                    />
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
