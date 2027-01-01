import { MoreHorizontal, Edit, Eye, Lock, LockOpen, LogIn } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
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
    onStatus: (id: number, active: boolean) => Promise<void>;
    onImpersonate: (id: number) => void;
};

export function AdminUserActions({ user, onEdit, onStatus, onImpersonate }: UserActions) {
    const { user: currentUser } = useAuth();
    const action = user.active ? "Khóa tài khoản" : "Mở khóa tài khoản";
    const StatusIcon = user.active ? Lock : LockOpen;
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const cancel = useRef<HTMLButtonElement>(null);
    const menuTrigger = useRef<HTMLButtonElement>(null);

    async function confirmStatus() {
        if (pending) return;
        setPending(true);
        setError("");
        try {
            await onStatus(user.id, !user.active);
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

                    {user.active && (
                        <DropdownMenuItem onClick={() => onImpersonate(user.id)} className="cursor-pointer max-md:min-h-11">
                            <LogIn className="size-4 mr-2" />
                            Đăng nhập với tư cách
                        </DropdownMenuItem>
                    )}
                    {currentUser && currentUser.id !== user.id && <>
                        <DropdownMenuSeparator className="bg-border" />
                        <DropdownMenuItem
                            variant={user.active ? "destructive" : "default"}
                            className={user.active ? "cursor-pointer max-md:min-h-11" : "cursor-pointer max-md:min-h-11 text-emerald-600 dark:text-emerald-400"}
                            onClick={() => { setError(""); setConfirmOpen(true); }}
                        >
                            <StatusIcon className="size-4 mr-2" />
                            {action}
                        </DropdownMenuItem>
                    </>}
                </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={confirmOpen} onOpenChange={open => { if (!pending) setConfirmOpen(open); }}>
                <DialogContent showCloseButton={false} initialFocus={cancel} finalFocus={menuTrigger}>
                    <DialogHeader>
                        <DialogTitle>{action}?</DialogTitle>
                        <DialogDescription className="break-words">
                            <span className="block font-medium text-foreground">{user.fullName}</span>
                            <span className="mb-3 block">{user.email}</span>
                            {user.active
                                ? "Người dùng sẽ bị đăng xuất khỏi tất cả thiết bị và chỉ có thể đăng nhập lại sau khi được mở khóa. Toàn bộ dữ liệu học tập sẽ được giữ lại."
                                : "Người dùng có thể đăng nhập và sử dụng lại tài khoản."}
                        </DialogDescription>
                    </DialogHeader>
                    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    <DialogFooter>
                        <Button ref={cancel} variant="outline" disabled={pending} onClick={() => setConfirmOpen(false)}>Hủy</Button>
                        <Button variant={user.active ? "destructive" : "default"} disabled={pending} onClick={() => void confirmStatus()}>
                            <StatusIcon className="size-4" />{pending ? "Đang xử lý…" : action}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
