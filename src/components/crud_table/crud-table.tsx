import type { UseQueryResult } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import React, { useEffect } from "react";

import { Input } from "@/components/ui/input";
import CustomTable from "@/components/table/custom-table";
import { DataTablePagination } from "@/components/table/data-table-pagination";
import { CardSort, DataTableViewOptions } from "@/components/table/data-table-view-options";
import useTable from "@/hooks/useTable";
import type { QueryParams } from "@/types/query";

interface CrudTableProps<T extends { id: number }> {
    columns: ColumnDef<T>[];
    useQuery: (params: QueryParams) => UseQueryResult<unknown, Error>;
    filterPlaceholder?: string;
    children?: React.ReactNode;
    renderCustomView?: (data: T[], isFetching: boolean) => React.ReactNode;
    dependencies?: unknown[];
    filterElement?: React.ReactNode;
    showSort?: boolean;
    onSelectionChange?: (selectedRows: T[]) => void;
    extraParams?: QueryParams;
}

export default function CrudTable<T extends { id: number }>({
    columns,
    useQuery,
    filterPlaceholder = "Tìm kiếm...",
    children,
    renderCustomView,
    dependencies,
    filterElement,
    showSort = false,
    onSelectionChange,
    extraParams,
}: CrudTableProps<T>) {
    const { table, isFetching, isError, refetch, filter, setFilter, setPagination } = useTable<T>({
        use: useQuery,
        columns,
        dependencies,
        extraParams,
    });

    const rowSelection = table.getState().rowSelection;
    useEffect(() => {
        if (onSelectionChange) {
            onSelectionChange(table.getFilteredSelectedRowModel().rows.map((row) => row.original));
        }
    }, [rowSelection, onSelectionChange, table]);

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2 py-4">
                <Input
                    placeholder={filterPlaceholder}
                    className="w-full md:max-w-sm" aria-label={filterPlaceholder}
                    value={filter}
                    onChange={(event) => {
                        setFilter(event.target.value);
                        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                    }}
                />
                {filterElement}
                {(showSort || renderCustomView) && <CardSort table={table} />}
                <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
                    {!renderCustomView && <DataTableViewOptions table={table} />}
                    {children}
                </div>
            </div>

            <div>
                {isError ? (
                    <div role="alert" className="rounded-lg border p-4 text-center text-sm">
                        Không tải được dữ liệu.
                        <button className="ml-2 underline" onClick={() => void refetch()}>Thử lại</button>
                    </div>
                ) : renderCustomView ? (
                    renderCustomView(
                        table.getRowModel().rows.map((row) => row.original),
                        isFetching
                    )
                ) : (
                    <div className="overflow-hidden rounded-md border">
                        <CustomTable onLoading={isFetching} columns={columns} table={table} />
                    </div>
                )}
                <div className="space-x-2 py-4">
                    <DataTablePagination table={table} />
                </div>
            </div>
        </div>
    );
}
