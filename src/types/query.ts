export type QueryParams = {
    page?: number;
    limit?: number;
    search?: string;
    sortOrder?: "ASC" | "DESC";
    sortBy?: string;
    role?: string;
    active?: boolean;
    status?: string;
};
