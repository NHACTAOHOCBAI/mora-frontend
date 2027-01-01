import type { Table } from "@tanstack/react-table";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    const columns = table.getAllColumns().filter(column => column.getCanSort());
    const labels: Record<string, string> = { default: "Sắp xếp mặc định" };
    for (const { id } of columns) labels[id] = columnLabelMap[id] || toReadableLabel(id);
    const directionLabel = sort?.desc ? "Giảm dần · Đổi sang tăng dần" : "Tăng dần · Đổi sang giảm dần";

    return (
        <div className="flex w-full items-center gap-1 md:w-auto">
        <Select
            items={labels}
            value={sort?.id ?? "default"}
            onValueChange={value => {
                if (value === null) return;
                table.setSorting(value === "default" ? [] : [{ id: value, desc: table.getColumn(value)?.getFirstSortDir() === "desc" }]);
                table.setPageIndex(0);
            }}
        >
            <SelectTrigger aria-label="Sắp xếp" className="flex-1 md:w-48" size="sm">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="default">{labels.default}</SelectItem>
                {columns.map(({ id }) => (
                    <SelectItem key={id} value={id}>{labels[id]}</SelectItem>
                ))}
            </SelectContent>
        </Select>
        {sort && <Button variant="outline" size="icon" className="size-8" aria-label={directionLabel} title={directionLabel}
            onClick={() => {
                table.setSorting([{ id: sort.id, desc: !sort.desc }]);
                table.setPageIndex(0);
            }}>
            {sort.desc ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
        </Button>}
        </div>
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
