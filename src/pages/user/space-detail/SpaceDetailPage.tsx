import { SpaceGuide } from "@/features/onboarding/Guide";
import { useResponsiveSidebar } from "@/hooks/use-mobile";
import { ErrorView } from "@/components/shared/ErrorView";
import { workspaceError } from "./workspace-error";
import { LockKeyhole, FileQuestion, WifiOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import type { Query } from "@tanstack/react-query";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import {
  Trash2,
  PanelLeft,
  MessageSquare,
  BookOpen,
  X,
  Settings,
  Pin,
} from "lucide-react";
import { useSpaceDetail } from "@/features/chat/hooks/useSpace";
import {
  useSendGroupMessage,
  useSendSpaceChatMessage,
  useSpaceChatHistory,
  useClearSpaceChatHistory,
} from "@/features/chat/hooks/useChat";
import { AI_CHAT_TIMEOUT_MS } from "@/features/chat/services/chat-api";
import { applyAiProgress } from "@/features/chat/ai-progress";
import { useSpaceSocket } from "@/features/chat/hooks/useSpaceSocket";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useMessagePins } from "@/features/chat/hooks/useMessagePins";
import { PinnedMessagesPanel } from "@/features/chat/components/PinnedMessagesPanel";
import { ChatContainer } from "@/features/chat/components/ChatContainer";
import { PdfViewer } from "@/features/chat/components/PdfViewer";
import { StudySetPanel } from "@/features/study/components/StudySetPanel";
import type {
  Message,
  AiProgressEvent,
  PendingAiChat,
  TypingNotification,
  SpaceDetailResponse,
} from "@/features/chat/types";
import type { DocumentResponse } from "@/features/chat/services/document-api";
import { Button } from "@/components/ui/button";
import { Popconfirm } from "@/components/ui/popconfirm";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api-error";

// Import subcomponents
import { SpaceSidebar } from "./components/SpaceSidebar";

function mergeMessages(previous: Message[], incoming: Message[]) {
  const byId = new Map(previous.map((message) => [message.id, message]));
  for (const message of incoming) {
    const requestId = message.requestId ?? byId.get(message.id)?.requestId;
    byId.set(message.id, { ...message, requestId });
  }
  return [...byId.values()].sort((left, right) => left.id - right.id);
}

export const SpaceDetailPage: React.FC = () => {
  const { spaceId: spaceIdParam } = useParams<{ spaceId: string }>();
  const spaceId = Number(spaceIdParam);
  const validSpaceId = Number.isSafeInteger(spaceId) && spaceId > 0;
  const queryClient = useQueryClient();
  const [pinsOpen, setPinsOpen] = useState(false);
  const pinButtonRef = useRef<HTMLButtonElement>(null);
  const [jumpToMessage, setJumpToMessage] = useState<{ id: number; token: number } | null>(null);

  const { user: currentUser } = useAuth();

  const [aiProgress, setAiProgress] = useState<Record<string, PendingAiChat>>({});
  const pendingAiRequest = useRef<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<Message[]>([]);
  const { isSidebarCollapsed, setIsSidebarCollapsed } = useResponsiveSidebar();
  const [searchParams, setSearchParams] = useSearchParams();
  const isStudyOpen = searchParams.get("view") === "study";
  const setIsStudyOpen = (open: boolean) => setSearchParams(open ? { view: "study" } : {});

  // Selective RAG Document Scope state
  const [selectedDocIdsForAi, setSelectedDocIdsForAi] = useState<number[]>([]);

  // PDF Viewer states
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentResponse | null>(null);
  const [retryError, setRetryError] = useState<unknown>(null);
  const [citationTarget,setCitationTarget]=useState<{documentId:number;page:number;messageId:number}>();
  const [draft,setDraft]=useState<{text:string}>();
  const [citationPage, setCitationPage] = useState(0);
  const [showBookmarks, setShowBookmarks] = useState(false);
  // Queries & Mutations
  const {
    data: space,
    isLoading: isSpaceLoading,
    error: spaceError,
    refetch: retrySpace,
    isFetching: isSpaceFetching,
  } = useSpaceDetail(spaceId, {
    enabled: validSpaceId,
    retry: false,
    refetchInterval: (query: Query<SpaceDetailResponse>) => {
      const docs = query.state.data?.documents;
      const hasProcessing = docs?.some(
        (d: DocumentResponse) =>
          d.status === "UPLOADING" ||
          d.status === "PARSING" ||
          d.status === "INDEXING",
      );
      return hasProcessing ? 3000 : false;
    },
  });

  // Resolve deep links against the latest access and document status, even within the same Space.
  useEffect(() => {
    const target = searchParams.get("documentId");
    if (!validSpaceId || (!target && !searchParams.has("studySetId"))) return;
    let cancelled = false;
    void retrySpace().then(({ data, isError }) => {
      if (cancelled || isError || !data) return;
      setSelectedDocument(null);
      if (!target) return;
      const doc = data.documents?.find(item => item.id === Number(target));
      if (!doc) {
        toast.error("Tài liệu không còn khả dụng.");
        void queryClient.invalidateQueries({ queryKey: ["library"] });
      }
      else if (doc.status !== "READY") {
        setIsSidebarCollapsed(false);
        if (doc.status === "FAILED") toast.error(doc.name + " · Xử lý tài liệu thất bại. Vui lòng kiểm tra lại tệp.");
        else toast.info(doc.name + " · Tài liệu đang được xử lý.");
      } else {
        const page = Number(searchParams.get("page"));
        setCitationPage(Number.isSafeInteger(page) && page > 0 ? page : 0);
        setShowBookmarks(searchParams.get("panel") === "bookmarks");
        setSelectedDocument(doc);
      }
      setSearchParams({}, { replace: true });
    });
    return () => { cancelled = true; };
  }, [queryClient, validSpaceId, spaceId, retrySpace, searchParams, setSearchParams, setIsSidebarCollapsed]);

  const pinsQuery = useMessagePins(spaceId, !!space);
  const pins = pinsQuery.data ?? [];
  const pinnedIds = new Set(pins.map(pin => pin.message.id));
  const handleStateChanged = useCallback((event: "connected" | "pins-changed" | "history-cleared") => {
    void queryClient.invalidateQueries({ queryKey: ["message-pins", spaceId] });
    if (event === "pins-changed") return;
    setLiveMessages([]);
    const queryKey = ["chat-history", "space", spaceId];
    if (event === "history-cleared") {
      void queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Message[]>(queryKey, []);
      const ownRequestId = pendingAiRequest.current;
      setAiProgress((previous) => Object.fromEntries(Object.entries(previous).filter(([id, event]) =>
        id === ownRequestId || event.stage === "completed" || event.stage === "failed",
      )));
    }
    void queryClient.invalidateQueries({ queryKey });
  }, [queryClient, spaceId]);
  const { togglePin } = pinsQuery;
  const handlePin = useCallback((messageId: number, pinned: boolean) => {
    void togglePin(messageId, pinned);
  }, [togglePin]);
  const handleJump = (messageId: number) => {
    setPinsOpen(false);
    setIsStudyOpen(false);
    setJumpToMessage({ id: messageId, token: Date.now() });
  };

  const sendGroupMessageMutation = useSendGroupMessage();
  const sendAiMessage = useSendSpaceChatMessage();
  // Chat History hooks (Initial load without 3s polling)
  const historyQuery = useSpaceChatHistory(spaceId, { enabled: validSpaceId });
  const spaceMessages = mergeMessages(liveMessages, historyQuery.data ?? []);

  // Clear History mutation
  const clearSpaceHistoryMutation = useClearSpaceChatHistory();

  // Typing users state
  const [typingMap, setTypingMap] = useState<
    Record<number, { name: string; expiry: number }>
  >({});

  const recordAiProgress = useCallback((event: AiProgressEvent) => {
    const expiresAt = Date.now() + AI_CHAT_TIMEOUT_MS;
    setAiProgress((previous) => applyAiProgress(previous, event, expiresAt));
  }, []);

  const handleAiProgress = useCallback((event: AiProgressEvent) => {
    recordAiProgress(event);
    if (event.stage === "completed") {
      void queryClient.invalidateQueries({ queryKey: ["chat-history", "space", spaceId] });
    }
  }, [queryClient, recordAiProgress, spaceId]);

  // Real-time WebSocket handlers
  const handleSocketMessageReceived = useCallback((message: Message) => {
    setLiveMessages((previous) => mergeMessages(previous, [message]));
    if (message.requestId && message.messageType === "AI_RESPONSE") {
      recordAiProgress({ requestId: message.requestId, sequence: Number.MAX_SAFE_INTEGER, stage: "completed" });
    }
  }, [recordAiProgress]);

  const handleSocketTypingReceived = useCallback(
    (info: TypingNotification) => {
      if (info.userId === currentUser?.id) return;

      if (info.typing) {
        setTypingMap((prev) => ({
          ...prev,
          [info.userId]: {
            name: info.fullName || "Thành viên",
            expiry: Date.now() + 3000,
          },
        }));
      } else {
        setTypingMap((prev) => {
          const copy = { ...prev };
          delete copy[info.userId];
          return copy;
        });
      }
    },
    [currentUser?.id],
  );

  const { sendTyping, isConnected } = useSpaceSocket({
    spaceId: validSpaceId ? spaceId : undefined,
    onMessageReceived: handleSocketMessageReceived,
    onAiProgress: handleAiProgress,
    onTypingReceived: handleSocketTypingReceived,
    onStateChanged: handleStateChanged,
  });

  // Tự động dọn dẹp các thông báo typing quá hạn
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingMap((prev) => {
        let changed = false;
        const next: Record<number, { name: string; expiry: number }> = {};
        for (const [idStr, val] of Object.entries(prev)) {
          if (val.expiry > now) {
            next[Number(idStr)] = val;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const typingUserNames = Object.values(typingMap).map((v) => v.name);

  // Initialize selected documents for AI scope when space loads
  useEffect(() => {
    if (space?.documents) {
      const readyDocIds = space.documents
        .filter((d: DocumentResponse) => d.status === "READY")
        .map((d: DocumentResponse) => d.id);
      // Keep source selection valid when asynchronous document processing completes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedDocIdsForAi((prev) => {
        if (prev.length === 0) return readyDocIds;
        // Keep valid ids
        return prev.filter((id) => readyDocIds.includes(id));
      });
    }
  }, [space?.documents]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLiveMessages([]);
    setAiProgress({});
    pendingAiRequest.current = null;
  }, [spaceId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAiProgress((previous) => {
        const now = Date.now();
        const live = Object.entries(previous).filter(([, event]) => event.expiresAt > now);
        return live.length === Object.keys(previous).length ? previous : Object.fromEntries(live);
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, []);

  // Handler toggle 1 tài liệu trong phạm vi AI
  const handleToggleDocForAi = (docId: number) => {
    setSelectedDocIdsForAi((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId],
    );
  };

  // Handler toggle tất cả tài liệu trong phạm vi AI
  const handleToggleAllDocsForAi = () => {
    if (!space?.documents) return;
    const readyDocIds = space.documents
      .filter((d: DocumentResponse) => d.status === "READY")
      .map((d: DocumentResponse) => d.id);
    if (selectedDocIdsForAi.length === readyDocIds.length) {
      setSelectedDocIdsForAi([]);
    } else {
      setSelectedDocIdsForAi(readyDocIds);
    }
  };

  // Gửi tin nhắn trao đổi nhóm (người-người)
  const handleSendGroupMessage = async (text: string) => {
    if (!text.trim()) return;

    sendGroupMessageMutation.mutate(
      { spaceId, text },
      {
        onSuccess: (newMsg) => {
          handleSocketMessageReceived(newMsg);
        },
        onError: (err: unknown) => {
          toast.error(getErrorMessage(err));
        },
      },
    );
  };

  // Gửi câu hỏi kích hoạt Trợ lý AI (@Mora Trigger)
  const handleSendMessageToAi = async (text: string) => {
    if (!text.trim() || pendingAiRequest.current) return;

    const requestId = crypto.randomUUID();
    pendingAiRequest.current = requestId;
    recordAiProgress({ requestId, sequence: 0, stage: "analyzing", question: text, fullName: currentUser?.fullName });
    let terminalStage: "completed" | "failed" = "completed";
    try {
      await sendAiMessage.mutateAsync({
        spaceId,
        question: text,
        requestId,
        history: spaceMessages.map(({ sender, text }) => ({ sender, text })),
        documentIds: selectedDocIdsForAi.length ? selectedDocIdsForAi : undefined,
      });
      void queryClient.invalidateQueries({queryKey:["onboarding"]});
    } catch (err) {
      terminalStage = "failed";
      toast.error(getErrorMessage(err));
    } finally {
      if (pendingAiRequest.current === requestId) {
        pendingAiRequest.current = null;
        recordAiProgress({ requestId, sequence: Number.MAX_SAFE_INTEGER, stage: terminalStage });
      }
    }
  };

  // Xác nhận xóa lịch sử cuộc trò chuyện
  const handleClearHistoryConfirm = async () => {
    await clearSpaceHistoryMutation.mutateAsync(spaceId);
    setLiveMessages([]);
    toast.success("Đã xóa sạch lịch sử cuộc trò chuyện!");
  };

  // Xử lý khi click vào nhãn nguồn trích dẫn
  const handleCitationClick = (pageNumber: number, documentId?: number, messageId?:number) => {
    setCitationTarget(documentId && messageId ? {documentId,page:pageNumber,messageId}:undefined);
    if (documentId && space?.documents) {
      const doc = space.documents.find(
        (d: DocumentResponse) => d.id === documentId,
      );
      if (doc) {
        setSelectedDocument(doc);
      }
    }
    setShowBookmarks(false);
    setCitationPage(pageNumber);
  };

  const invalidSpaceId = !validSpaceId;
  if (invalidSpaceId || spaceError || retryError) {
    const state = workspaceError(spaceError || retryError, invalidSpaceId);
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background text-foreground">
        <ErrorView illustration={state.kind === "missing" ? "workspace-missing" : state.kind === "forbidden" ? "workspace-forbidden" : "workspace-connection"} icon={state.kind === "forbidden" ? <LockKeyhole /> : state.kind === "missing" ? <FileQuestion /> : <WifiOff />}
          title={state.title} description={state.description}
          code={state.kind === "forbidden" ? "403" : state.kind === "missing" ? "404" : undefined}>
          {state.retry && <Button className="h-10 w-full" disabled={isSpaceFetching || !!retryError} onClick={() => {
            setRetryError(spaceError);
            void retrySpace().finally(() => setRetryError(null));
          }}>{isSpaceFetching || retryError ? "Đang thử lại..." : "Thử lại"}</Button>}
          <Button className="h-10 w-full" variant={state.retry ? "ghost" : "default"} render={<Link to="/app" />}>Về danh sách không gian</Button>
        </ErrorView>
      </div>
    );
  }

  const isOwner = space?.currentUserRole === "OWNER";

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-background text-foreground transition-colors duration-200">
      {space && <SpaceGuide id={space.id} canUpload={space.currentUserRole!=="VIEWER"} ready={!!space.documents?.some(d=>d.status==="READY")} refresh={retrySpace}
        open={()=>setSelectedDocument(space.documents?.find(d=>d.status==="READY")??null)}
        ask={()=>{const doc=selectedDocument?.status==="READY"?selectedDocument:space.documents?.find(d=>d.status==="READY");
          if(doc){setIsStudyOpen(false);setSelectedDocIdsForAi([doc.id]);setSelectedDocument(null);setDraft({text:"@Mora Hãy nêu ý chính của "+doc.name+" và dẫn trang minh họa."});}}}/>}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 border-b border-border bg-card px-3 md:flex-nowrap md:px-6">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2 [@media(max-height:400px)]:h-10">
            <Button
              variant="ghost"
              size="icon"
              id="space-documents-toggle"
              aria-label="Đóng/mở tài liệu"
              aria-expanded={!isSidebarCollapsed}
              aria-controls="space-documents-sidebar"
              onClick={() => setIsSidebarCollapsed((v) => !v)}
            >
              <PanelLeft className="size-4" />
            </Button>
            <div className="min-w-0 truncate text-sm">
              <Link to="/app" className="text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Không gian học tập</Link>
              <span className="mx-2 text-muted-foreground" aria-hidden="true">/</span>
              <h1 className="inline font-semibold" title={space?.name || "Đang tải..."}>{space?.name || "Đang tải..."}</h1>
            </div>
        </div>
        <nav aria-label="Không gian học" className="order-3 flex h-11 w-full gap-1 overflow-x-auto md:order-none md:w-auto">
            <button
              type="button"
              onClick={() => setIsStudyOpen(false)}
              aria-pressed={!isStudyOpen}
              className="relative inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap px-3 text-sm lg:px-4 font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 rounded-sm"
            >
              <MessageSquare className="size-4" aria-hidden="true" />
              Hỏi đáp
              <span
                aria-hidden="true"
                className={`absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-primary transition-transform duration-200 motion-reduce:transition-none ${isStudyOpen ? "scale-x-0" : "scale-x-100"}`}
              />
            </button>
            <button
              type="button"
              onClick={() => setIsStudyOpen(true)}
              aria-pressed={isStudyOpen}
              className="relative inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap px-3 text-sm lg:px-4 font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 rounded-sm"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              Ôn tập
              <span
                aria-hidden="true"
                className={`absolute bottom-0 inset-x-3 h-0.5 rounded-full bg-primary transition-transform duration-200 motion-reduce:transition-none ${isStudyOpen ? "scale-x-100" : "scale-x-0"}`}
              />
            </button>
            <Link
              to={`/space/${spaceId}/settings`}
              className="relative inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 lg:px-4"
            >
              <Settings className="size-4" aria-hidden="true" />
              Cài đặt
            </Link>
        </nav>
      </div>
      <div className="flex flex-1 min-h-0 relative">
        {/* 1. Left Sidebar */}
        <SpaceSidebar
          space={space}
          isSpaceLoading={isSpaceLoading}
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
          selectedDocumentId={selectedDocument?.id || null}
          onSelectDocument={doc => { setShowBookmarks(false); setCitationPage(0); setSelectedDocument(doc); }}
          currentUserId={currentUser?.id}
        />

        <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden bg-muted/50 p-2 sm:p-3 lg:p-5 gap-3 xl:gap-5">
          <section
            className={`flex-1 min-w-0 min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card max-w-[1200px] mx-auto @container ${selectedDocument ? "hidden lg:flex" : "flex"}`}
          >
            {isStudyOpen && space && (
              <StudySetPanel
                spaceId={spaceId}
                documents={space.documents || []}
                onCitation={(page, documentId) =>
                  handleCitationClick(page, documentId)
                }
              />
            )}
            <div className={isStudyOpen ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
              <div role="toolbar" aria-label="Công cụ hội thoại" className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-2 @xl:px-5 [@media(max-height:400px)]:h-9">
                <div className="flex items-center gap-1">
                  <Button ref={pinButtonRef} variant="ghost" size="sm" aria-label="Tin đã ghim" onClick={() => setPinsOpen(true)}>
                    <Pin className="size-3.5" />
                    Đã ghim
                    {pinsQuery.isSuccess && <span className="text-xs text-muted-foreground">{pins.length}</span>}
                  </Button>
                  <Popconfirm
                    title="Xóa lịch sử hội thoại?"
                    description="Toàn bộ tin nhắn, câu hỏi đáp và tin đã ghim trong Space này sẽ bị xóa vĩnh viễn."
                    confirmLabel="Xóa lịch sử"
                    pending={clearSpaceHistoryMutation.isPending}
                    onConfirm={handleClearHistoryConfirm}
                    trigger={<Button variant="ghost" size="icon" aria-label="Xóa lịch sử hội thoại" disabled={(!isOwner && currentUser?.role !== "ROLE_ADMIN") || spaceMessages.length === 0}><Trash2 className="size-4" /></Button>}
                  />
                </div>
              </div>
              <ChatContainer draft={draft}
                messages={spaceMessages}
                isHistoryLoading={historyQuery.isPending}
                hasHistoryError={historyQuery.isError}
                onRetryHistory={() => { void historyQuery.refetch(); }}
                pendingAiChats={Object.values(aiProgress).filter(({ stage }) => stage !== "completed" && stage !== "failed")}
                aiProgressAvailable={isConnected}
                pinnedIds={pinnedIds}
                pendingPinIds={pinsQuery.pendingIds}
                onPin={handlePin}
                pinsAvailable={pinsQuery.isSuccess}
                jumpToMessage={jumpToMessage}
                onSendMessage={handleSendMessageToAi}
                onSendGroupMessage={handleSendGroupMessage}
                isLoading={sendAiMessage.isPending}
                onCitationClick={handleCitationClick}
                selectedDocCount={selectedDocIdsForAi.length}
                totalDocCount={
                  space?.documents?.filter(
                    (d: DocumentResponse) => d.status === "READY",
                  ).length || 0
                }
                currentUserId={currentUser?.id}
                typingUsers={typingUserNames}
                onTyping={sendTyping}
                documents={space?.documents || []}
                selectedDocumentIds={selectedDocIdsForAi}
                onToggleDocument={handleToggleDocForAi}
                onToggleAllDocuments={handleToggleAllDocsForAi}
                membersCount={space?.memberCount || 1}
              />
            </div>
          </section>

          {selectedDocument && (
            <section className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center justify-between gap-3 p-3 border-b border-border">
                <span className="min-w-0 truncate text-sm">
                  {selectedDocument.name}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Đóng PDF và quay lại"
                  onClick={() => setSelectedDocument(null)}
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="flex-1 min-h-0">
                <PdfViewer
                  citationTarget={citationTarget}
                  key={selectedDocument.id}
                  documentId={selectedDocument.id}
                  url={selectedDocument.storageUrl}
                  showBookmarks={showBookmarks}
                  currentPage={citationPage}
                  onPageChange={setCitationPage}
                />
              </div>
            </section>
          )}
        </div>
      </div>

      <PinnedMessagesPanel
        open={pinsOpen}
        onOpenChange={setPinsOpen}
        pins={pins}
        isLoading={pinsQuery.isLoading}
        isError={pinsQuery.isError}
        onRetry={() => { void pinsQuery.refetch(); }}
        pendingIds={pinsQuery.pendingIds}
        onUnpin={messageId => handlePin(messageId, false)}
        onJump={handleJump}
        returnFocus={pinButtonRef}
      />

    </div>
  );
};
