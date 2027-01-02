import { Link } from "react-router-dom";
import type { NoteSource } from "./notes-api";

export function NoteSourceLink({ spaceId, source }: { spaceId: number; source: NoteSource | null }) {
  const style = "block truncate text-sm text-muted-foreground";
  if (!source?.available) return <span className={style}>{source ? "Nguồn đã bị xóa" : "Chưa gắn nguồn"}</span>;
  const label = source.messageId ? source.label ?? "Tin nhắn" : `${source.label} · Trang ${source.pageNumber}`;
  const query = source.messageId ? `messageId=${source.messageId}` : `documentId=${source.documentId}&page=${source.pageNumber}`;
  return <Link className={style + " hover:underline"} title={label} to={`/space/${spaceId}?${query}`}>{label}</Link>;
}
