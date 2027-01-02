import { MapPin } from "lucide-react";

type CitationChipProps = {
  documentName?: string;
  documentId?: number;
  pageNumber: number;
  onClick: () => void;
};

export function CitationChip({ documentName, documentId, pageNumber, onClick }: CitationChipProps) {
  const documentLabel = documentName || (documentId ? `Tài liệu #${documentId}` : "");
  const page = `Trang ${pageNumber}`;
  const label = documentLabel ? `${documentLabel} - ${page}` : page;

  return (
    <button type="button" title={label} onClick={onClick}
      className="flex cursor-pointer h-7 min-w-0 max-w-[min(100%,260px)] items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold transition-all duration-200 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
      <MapPin className="w-2.5 h-2.5 shrink-0 text-primary" />
      <span className="truncate">{label}</span>
    </button>
  );
}
