import { MoreHorizontal, Edit, Eye, Trash2, LogIn } from "lucide-react";
import { Link } from "react-router-dom";
import { useRef, useState } from "react";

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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/api-error";

type UserActions = {
    user: UserResponse;
    onEdit: (user: UserResponse) => void;
    onDelete: (id: number) => Promise<void>;
    onImpersonate: (id: number) => void;
};

export function AdminUserActions({ user, onEdit, onDelete, onImpersonate }: UserActions) {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const cancel = useRef<HTMLButtonElement>(null);
    const menuTrigger = useRef<HTMLButtonElement>(null);

    async function confirmDelete() {
        if (pending) return;
        setPending(true);
        setError("");
        try {
            await onDelete(user.id);
            setConfirmOpen(false);
        } catch (cause) {
            setError(getErrorMessage(cause));
        } finally {
            setPending(false);
        }
    }
    return (
        <div className="flex justify-end gap-1 md:pr-4">
            <DropdownMenu>
                <DropdownMenuTrigger ref={menuTrigger} className="h-8 w-8 p-0 cursor-pointer hover:bg-muted inline-flex items-center justify-center rounded-lg border border-transparent transition-colors">
                    <span className="sr-only">Mở menu</span>
                    <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)] bg-card border border-border">
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Tác vụ thành viên</DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator className="bg-border" />

                    <DropdownMenuItem
                        render={<Link to={`/admin/users/${user.id}`} />}
                        className="cursor-pointer max-md:min-h-11"
                    >
                        <Eye className="w-4 h-4 mr-2" />
                        <span>Xem chi tiết</span>
                    </DropdownMenuItem>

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
                    <DropdownMenuItem variant="destructive" className="cursor-pointer max-md:min-h-11"
                        onClick={() => { setError(""); setConfirmOpen(true); }}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        <span>Xóa thành viên</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={confirmOpen} onOpenChange={open => { if (!pending) setConfirmOpen(open); }}>
                <DialogContent showCloseButton={false} initialFocus={cancel} finalFocus={menuTrigger}>
                    <DialogHeader>
                        <DialogTitle className="break-words">Xóa thành viên {user.fullName || user.email}?</DialogTitle>
                        <DialogDescription className="break-words">
                            Tài khoản {user.email} cùng các không gian học tập, tài liệu và lịch sử chat liên quan sẽ bị xóa vĩnh viễn.
                        </DialogDescription>
                    </DialogHeader>
                    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    <DialogFooter>
                        <Button ref={cancel} variant="outline" disabled={pending} onClick={() => setConfirmOpen(false)}>Hủy</Button>
                        <Button variant="destructive" disabled={pending} onClick={() => void confirmDelete()}>
                            {pending ? "Đang xóa…" : "Xóa thành viên"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
