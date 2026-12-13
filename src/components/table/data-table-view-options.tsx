import type { Table } from "@tanstack/react-table";
import { Settings2 } from "lucide-react";

import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const columnLabelMap: Record<string, string> = {
    id: "ID",
    planTier: "Gói",
    ownerName: "Chủ sở hữu",
    memberCount: "Thành viên",
    documentCount: "Tài liệu",
    lastActivityAt: "Hoạt động gần nhất",
    spaceName: "Không gian",
    uploadedByName: "Người tải",
    fileSize: "Dung lượng",
    status: "Trạng thái",
    updatedAt: "Cập nhật",
    name: "Tên",
    fullName: "Họ và tên",
    email: "Email",
    role: "Vai trò",
    active: "Trạng thái",
};

const toReadableLabel = (value: string) =>
    value
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .trim();

export function CardSort<TData>({ table }: { table: Table<TData> }) {
    const sort = table.getState().sorting[0];
    return (
        <select
            aria-label="Sắp xếp"
            className="h-11 w-full rounded-lg border bg-card px-3 text-base md:h-8 md:w-auto md:text-sm"
            value={sort ? (sort.desc ? '-' : '+') + sort.id : ""}
            onChange={event => {
                const value = event.target.value;
                table.setSorting(value ? [{ id: value.slice(1), desc: value.startsWith('-') }] : []);
                table.setPageIndex(0);
            }}
        >
            <option value="">Sắp xếp mặc định</option>
            {table.getAllColumns().filter(column => column.getCanSort()).map(column => (
                <optgroup key={column.id} label={columnLabelMap[column.id] || toReadableLabel(column.id)}>
                    {[false, true].map(desc => (
                        <option key={String(desc)} value={(desc ? '-' : '+') + column.id}>
                            {columnLabelMap[column.id] || toReadableLabel(column.id)} · {desc ? 'Giảm dần' : 'Tăng dần'}
                        </option>
                    ))}
                </optgroup>
            ))}
        </select>
    );
}

export function DataTableViewOptions<TData>({
    table,
}: {
    table: Table<TData>;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="border border-border bg-background hover:bg-muted hover:text-foreground inline-flex shrink-0 items-center justify-center rounded-lg text-sm font-medium transition-all outline-none select-none ml-2 h-8 gap-1.5 px-2.5 cursor-pointer">
                <Settings2 className="size-4" />
                Hiển thị
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Bật/tắt cột</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {table
                    .getAllColumns()
                    .filter(
                        (column) =>
                            typeof column.accessorFn !== "undefined" && column.getCanHide()
                    )
                    .map((column) => {
                        const metaLabel = (column.columnDef.meta as { label?: string } | undefined)?.label;
                        const displayLabel = metaLabel || columnLabelMap[column.id] || toReadableLabel(column.id);

                        return (
                            <DropdownMenuCheckboxItem
                                key={column.id}
                                checked={column.getIsVisible()}
                                onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                            >
                                {displayLabel}
                            </DropdownMenuCheckboxItem>
                        );
                    })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
