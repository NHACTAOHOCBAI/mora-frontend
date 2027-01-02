import { useMemo, useState } from "react";

import type { UseQueryResult } from "@tanstack/react-query";
import {
    getCoreRowModel,
    type ColumnDef,
    type SortingState,
    useReactTable,
    type VisibilityState,
} from "@tanstack/react-table";

import type { QueryParams } from "@/types/query";

type TableDataPayload<T> = {
    pagination: {
        total: number;
        page?: number;
        limit?: number;
    };
    data: T[];
};

type WrappedTableDataPayload<T> = {
    data: TableDataPayload<T>;
};

type ApiListPayload<T> = {
    data: T[];
    meta?: {
        pagination?: {
            total?: number;
            page?: number;
            limit?: number;
        };
    };
};

interface UseTableProps<T> {
    use: (params: QueryParams) => UseQueryResult<unknown, Error>;
    columns: ColumnDef<T>[];
    defaultPageSize?: number;
    dependencies?: readonly unknown[];
    extraParams?: QueryParams;
}

function isTableDataPayload<T>(value: unknown): value is TableDataPayload<T> {
    if (!value || typeof value !== "object") {
        return false;
    }

    const candidate = value as { pagination?: unknown; data?: unknown };
    return (
        typeof candidate.pagination === "object" &&
        candidate.pagination !== null &&
        Array.isArray(candidate.data)
    );
}

const normalizePayload = <T,>(
    value: unknown
): TableDataPayload<T> => {
    if (isTableDataPayload<T>(value)) {
        return value;
    }

    const wrapped = value as WrappedTableDataPayload<T> | undefined;
    if (wrapped?.data && isTableDataPayload<T>(wrapped.data)) {
        return wrapped.data;
    }

    const apiPayload = value as ApiListPayload<T> | undefined;
    if (apiPayload && Array.isArray(apiPayload.data)) {
        const pagination = apiPayload.meta?.pagination;
        return {
            pagination: {
                total: pagination?.total ?? apiPayload.data.length,
                page: pagination?.page,
                limit: pagination?.limit,
            },
            data: apiPayload.data,
        };
    }

    return {
        pagination: {
            total: 0,
            page: 1,
            limit: 10,
        },
        data: [],
    };
};

const useTable = <T,>({ use, columns, defaultPageSize = 10, dependencies = [], extraParams = {} }: UseTableProps<T>) => {
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: defaultPageSize,
    });
    const [filter, setFilter] = useState("");
    const [sorting, setSorting] = useState<SortingState>([]);
    const [rowSelection, setRowSelection] = useState({});

    const [previousDependencies, setPreviousDependencies] = useState(dependencies);
    if (dependencies.length !== previousDependencies.length ||
        dependencies.some((value, index) => !Object.is(value, previousDependencies[index]))) {
        setPreviousDependencies(dependencies);
        setPagination({ ...pagination, pageIndex: 0 });
    }

    const { data, isFetching, isError, error, refetch } = use({
        ...extraParams,
        page: pagination.pageIndex + 1,
        limit: pagination.pageSize,
        search: filter,
        sortBy: sorting[0]?.id,
        sortOrder: sorting[0]?.desc ? "DESC" : "ASC",
    });

    const normalizedData = normalizePayload<T>(data);

    const totalPages = useMemo(() => {
        return Math.max(
            1,
            Math.ceil((normalizedData.pagination.total ?? 0) / pagination.pageSize)
        );
    }, [normalizedData.pagination.total, pagination.pageSize]);

    if (data && !isFetching && !isError && pagination.pageIndex >= totalPages) {
        setPagination({ ...pagination, pageIndex: totalPages - 1 });
    }

    // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table exposes a mutable table instance.
    const table = useReactTable<T>({
        data: normalizedData.data,
        columns,
        pageCount: totalPages,
        getCoreRowModel: getCoreRowModel(),

        manualPagination: true,
        onPaginationChange: setPagination,

        manualSorting: true,
        onSortingChange: setSorting,

        onColumnVisibilityChange: setColumnVisibility,
        onRowSelectionChange: setRowSelection,

        state: {
            columnVisibility,
            pagination,
            sorting,
            rowSelection,
        },
    });

    return {
        table,
        filter,
        setFilter,
        setPagination,
        rowSelection,
        setRowSelection,
        isFetching,
        isError,
        error,
        refetch,
    };
};

export default useTable;
