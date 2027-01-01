import { useState } from "react";
import { useResponsiveSidebar } from "@/hooks/use-mobile";
import type { DocumentResponse } from "@/features/chat/services/document-api";

export function useSpacePanels() {
  const sidebar = useResponsiveSidebar();
  const [selectedDocument, setSelectedDocument] = useState<DocumentResponse | null>(null);
  const [citationPage, setCitationPage] = useState(0);
  const [showBookmarks, setShowBookmarks] = useState(false);
  return { ...sidebar, selectedDocument, setSelectedDocument, citationPage, setCitationPage, showBookmarks, setShowBookmarks };
}
