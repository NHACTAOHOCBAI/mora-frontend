import type { SpaceResponse } from "../types";

export type SpaceSort = "newest" | "oldest" | "name" | "nameDesc";
export function filterAndSortSpaces(
  spaces: SpaceResponse[],
  search: string,
  sort: SpaceSort,
) {
  const query = search.trim().toLocaleLowerCase("vi");
  return spaces
    .filter((space) => space.name.toLocaleLowerCase("vi").includes(query))
    .sort((a, b) => {
      if (sort === "name" || sort === "nameDesc") {
        const byName = a.name.localeCompare(b.name, "vi") || a.id - b.id;
        return sort === "name" ? byName : -byName;
      }
      const newestFirst = (
        (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
        b.id - a.id
      );
      return sort === "newest" ? newestFirst : -newestFirst;
    });
}
export function canDeleteSpace(space: SpaceResponse, userRole?: string) {
  return space.currentUserRole === "OWNER" || userRole === "ROLE_ADMIN";
}

export function paginateSpaces(
  spaces: SpaceResponse[],
  page: number,
  pageSize: number,
) {
  return spaces.slice((page - 1) * pageSize, page * pageSize);
}
