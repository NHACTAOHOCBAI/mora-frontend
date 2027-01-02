import { useLeavePdfNote } from "@/features/notes/source-note-context";
import { SpaceWorkspace } from "./SpaceWorkspace";
import { useSpacePanels } from "./useSpacePanels";
import { ErrorView } from "@/components/shared/ErrorView";
import { workspaceError } from "./workspace-error";
import { LockKeyhole, FileQuestion, WifiOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import {
  Trash2,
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
import { StudySetPanel } from "@/features/study/components/StudySetPanel";
import type {
  Message,
  AiProgressEvent,
  PendingAiChat,
  TypingNotification,
} from "@/features/chat/types";
import type { DocumentResponse } from "@/features/chat/services/document-api";
import { Button } from "@/components/ui/button";
import { Popconfirm } from "@/components/ui/popconfirm";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api-error";


function mergeMessages(previous: Message[], incoming: Message[]) {
  const byId = new Map(previous.map((message) => [message.id, message]));
  for (const message of incoming) {
    const requestId = message.requestId ?? byId.get(message.id)?.requestId;
    byId.set(message.id, { ...message, requestId });
  }
  return [...byId.values()].sort((left, right) => left.id - right.id);
}

export const SpaceDetailPage: React.FC = () => {
  const leavePdfNote = useLeavePdfNote();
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
  const panels = useSpacePanels();
  const { setIsSidebarCollapsed, setSelectedDocument, setCitationPage, setShowBookmarks } = panels;
  const [searchParams, setSearchParams] = useSearchParams();
  const isStudyOpen = searchParams.get("view") === "study";
  const setIsStudyOpen = (open: boolean) => setSearchParams(open ? { view: "study" } : {});

  // Selective RAG Document Scope state
  const [selectedDocIdsForAi, setSelectedDocIdsForAi] = useState<number[]>([]);

  const [retryError, setRetryError] = useState<unknown>(null);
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
  }, [queryClient, validSpaceId, spaceId, retrySpace, searchParams, setSearchParams,
    setIsSidebarCollapsed, setCitationPage, setSelectedDocument, setShowBookmarks]);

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

  const linkedMessageId = Number(searchParams.get("messageId"));
  const linkedMessage = useMemo(() => linkedMessageId > 0 && historyQuery.isSuccess
    ? { id: linkedMessageId, token: 0 } : null, [linkedMessageId, historyQuery.isSuccess]);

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
  const handleCitationClick = (pageNumber: number, documentId?: number) => {
    if (documentId && space?.documents) {
      const doc = space.documents.find(
        (d: DocumentResponse) => d.id === documentId,
      );
      if (doc) {
        if (!leavePdfNote(doc.id)) return;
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
          <Button className="h-10 w-full" variant={state.retry ? "ghost" : "default"} nativeButton={false} role="link" render={<Link to="/app" />}>Về danh sách không gian</Button>
        </ErrorView>
      </div>
    );
  }

  const isOwner = space?.currentUserRole === "OWNER";

  return (
    <>
      <SpaceWorkspace spaceId={spaceId} space={space} isSpaceLoading={isSpaceLoading}
        active={isStudyOpen ? "study" : "chat"} panels={panels}>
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
          <ChatContainer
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
            jumpToMessage={linkedMessage ?? jumpToMessage}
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
      </SpaceWorkspace>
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

    </>
  );
};
