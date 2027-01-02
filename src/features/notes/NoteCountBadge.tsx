import { useQuery } from "@tanstack/react-query";
import { notesApi } from "./notes-api";

export function NoteCountBadge({ spaceId }: { spaceId: number }) {
  const { data: count } = useQuery({
    queryKey: ["space-notes", spaceId],
    queryFn: ({ signal }) => notesApi.list(spaceId, signal),
    select: workspace => workspace.notes.length,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (count == null) return null;
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-medium tabular-nums text-foreground">
      {count}
    </span>
  );
}
