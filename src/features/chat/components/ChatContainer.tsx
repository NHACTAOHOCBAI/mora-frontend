import React, { useState, useRef, useEffect, useCallback, useId } from "react";
import {
  ArrowUp,
  FileText,
  ChevronDown,
  Bot,
  User,
  MapPin,
  Loader2,
  Sparkles,
  Copy,
  Check,
  Pin,
} from "lucide-react";
import { MarkdownResponse } from "@/components/shared/MarkdownResponse";
import type { Message, Citation, PendingAiChat } from "../types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import type { DocumentResponse } from "../services/document-api";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn, toAlias } from "@/lib/utils";
import { canGroupMessages, getMessageKind } from "../utils/message-grouping";

interface MemoizedMessageItemProps {
  message: Message;
  isPinned?: boolean;
  pinPending?: boolean;
  pinsAvailable?: boolean;
  onPin?: (messageId: number, pinned: boolean) => void;
  isAI: boolean;
  isAiQuery: boolean;
  isSelf: boolean;
  isGroupStart: boolean;
  isGroupEnd: boolean;
  copiedId: number | null;
  onCitationClick: (pageNumber: number, documentId?: number) => void;
  handleCopyText: (id: number, text: string) => void;
  pendingStatus?: string;
}

const MemoizedMessageItem = React.memo(
  ({
    message,
    isPinned,
    pinPending,
    pinsAvailable,
    onPin,
    isAI,
    isAiQuery,
    isSelf,
    isGroupStart,
    isGroupEnd,
    copiedId,
    onCitationClick,
    handleCopyText,
    pendingStatus,
  }: MemoizedMessageItemProps) => {
    const [showTimestamp, setShowTimestamp] = useState(false);
    const timestampId = useId();
    const touchStart = useRef<{ x: number; y: number } | null>(null);
    const timestamp = new Date(message.timestamp);
    const canCopyAnswer = isAI && message.id > 0 && !!message.text.trim();
    const hasTimestamp = Number.isFinite(timestamp.getTime());
    const timeLabel = hasTimestamp
      ? timestamp.toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    const fullTimeLabel = hasTimestamp ? timestamp.toLocaleString("vi-VN") : "";
    return (
      <div
        key={message.id}
        data-message-id={pendingStatus ? undefined : message.id}
        data-group-start={isGroupStart}
        data-group-end={isGroupEnd}
        className={cn(
          "group/message flex items-end gap-2",
          isAI ? "max-w-full md:max-w-3xl" : "max-w-[88%]",
          isSelf && !isAI ? "ml-auto justify-end" : "mr-auto",
          onPin && message.id > 0 && (isSelf && !isAI ? "pl-8" : "pr-8"),
        )}
      >
        {(!isSelf || isAI) && <div className="w-8 shrink-0" aria-hidden="true" />}

        {/* Bubble Container */}
        <div
          className={`gap-1 min-w-0 max-w-full flex flex-col ${isSelf && !isAI ? "items-end" : "items-start"}`}
        >
          {isGroupStart && (!isSelf || isAI || isAiQuery) && (
            <div className="flex flex-wrap items-center gap-2 px-1 type-meta text-muted-foreground">
              {(!isSelf || isAI) && (
                <span>
                  {isAI ? "Trợ lý AI Mora" : message.fullName || "Thành viên"}
                </span>
              )}
              {isAiQuery && (
                <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] px-1.5 py-0 h-5 font-semibold gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  Hỏi Mora
                </Badge>
              )}
            </div>
          )}

          {/* Keep the bubble selectable and its nested links/buttons interactive. */}
          <div className="relative min-w-0 max-w-full">
        {(!isSelf || isAI) && (
          <div
            className="absolute -left-10 bottom-0 w-8"
            data-message-avatar={isGroupEnd || isAI ? "visible" : "placeholder"}
          >
            {(isGroupEnd || isAI) && (
              <Avatar className="w-8 h-8 border border-border shadow-xs">
                {isAI ? (
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    <Bot className="w-4 h-4" />
                  </AvatarFallback>
                ) : (
                  <>
                    <AvatarImage
                      src={message.userAvatar}
                      alt={message.fullName || "Thành viên"}
                    />
                    <AvatarFallback className="bg-muted text-foreground text-[10px] font-bold">
                      {message.fullName ? (
                        toAlias(message.fullName)
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                    </AvatarFallback>
                  </>
                )}
              </Avatar>
            )}
          </div>
        )}

          <Tooltip disabled={!hasTimestamp || showTimestamp}>
            <TooltipTrigger
              render={<div />}
              tabIndex={pendingStatus ? undefined : 0}
              aria-describedby={
                hasTimestamp
                  ? `${timestampId}${showTimestamp ? "-touch" : ""}`
                  : undefined
              }
              onPointerDown={(event) => {
                touchStart.current =
                  event.pointerType === "touch"
                    ? { x: event.clientX, y: event.clientY }
                    : null;
              }}
              onPointerUp={(event) => {
                const start = touchStart.current;
                touchStart.current = null;
                if (event.pointerType !== "touch" || !start || !hasTimestamp)
                  return;
                if (
                  Math.hypot(event.clientX - start.x, event.clientY - start.y) >
                  8
                )
                  return;
                if (
                  (event.target as HTMLElement).closest("a,button,input") ||
                  window.getSelection()?.toString()
                )
                  return;
                setShowTimestamp((value) => !value);
              }}
              onPointerCancel={() => {
                touchStart.current = null;
              }}
              className={`px-3 py-2 rounded-2xl text-xs leading-5 border select-text relative group max-w-full wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring ${
                isAI
                  ? "bg-card border-border text-foreground shadow-xs hover:border-primary/30 transition-colors"
                  : isAiQuery
                    ? "bg-primary/5 border-primary/20 text-foreground font-medium"
                    : isSelf
                      ? "bg-primary text-primary-foreground border-primary font-medium shadow-xs"
                      : "bg-card border-border text-foreground"
              }`}
            >
              {pendingStatus ? (
                <div className="flex items-center gap-2 text-muted-foreground" role="status">
                  <Loader2 className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
                  {pendingStatus}
                </div>
              ) : (
                <MarkdownResponse text={message.text} />
              )}

              {/* Copy text action */}
              {canCopyAnswer && (
                <button
                  onClick={() => handleCopyText(message.id, message.text)}
                  className="absolute top-2 right-2 p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-muted transition-all text-muted-foreground cursor-pointer"
                  title="Sao chép nội dung câu trả lời"
                >
                  {copiedId === message.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </TooltipTrigger>
            <TooltipContent id={timestampId} role="tooltip">
              {fullTimeLabel}
            </TooltipContent>
          </Tooltip>
          {onPin && message.id > 0 && (
            <button
              type="button"
              disabled={pinPending || !pinsAvailable}
              onClick={() => onPin(message.id, !isPinned)}
              aria-label={isPinned ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn"}
              aria-pressed={!!isPinned}
              title={isPinned ? "Bỏ ghim tin nhắn" : "Ghim cho cả nhóm"}
              className={cn(
                "absolute top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 [@media(hover:hover)]:opacity-0 group-hover/message:opacity-100 group-focus-within/message:opacity-100",
                isSelf && !isAI ? "right-full mr-1" : "left-full ml-1",
                isPinned && "text-foreground [@media(hover:hover)]:opacity-100",
              )}
            >
              <Pin className="size-3.5" fill={isPinned ? "currentColor" : "none"} />
            </button>
          )}
          </div>
          {showTimestamp && hasTimestamp && (
            <time
              id={`${timestampId}-touch`}
              dateTime={timestamp.toISOString()}
              className="type-meta text-muted-foreground px-1"
            >
              {timeLabel}
            </time>
          )}

          {/* Citations */}
          {isAI &&
            message.citations &&
            message.citations.length > 0 &&
            (() => {
              const uniqueCitationsMap = new Map<
                string,
                {
                  pageNumber: number;
                  documentId?: number;
                  documentName?: string;
                  quotes: string[];
                }
              >();

              message.citations.forEach((citation: Citation) => {
                const docId = citation.documentId;
                const docName = citation.documentName;
                const pageNum = citation.pageNumber;
                const key = `${docId || docName || "doc"}_${pageNum}`;

                const existing = uniqueCitationsMap.get(key);
                if (!existing) {
                  uniqueCitationsMap.set(key, {
                    pageNumber: pageNum,
                    documentId: docId,
                    documentName: docName,
                    quotes: citation.quote ? [citation.quote] : [],
                  });
                } else {
                  if (
                    citation.quote &&
                    !existing.quotes.includes(citation.quote)
                  ) {
                    existing.quotes.push(citation.quote);
                  }
                }
              });

              const uniqueCitations = Array.from(uniqueCitationsMap.values());
              if (uniqueCitations.length === 0) return null;

              return (
                <div className="flex flex-wrap gap-1.5 pt-0.5 pl-1">
                  {uniqueCitations.map((citation, idx) => {
                    const docId = citation.documentId;
                    const docDisplayName = citation.documentName
                      ? `${citation.documentName} - Trang ${citation.pageNumber}`
                      : docId
                        ? `Tài liệu #${docId} - Trang ${citation.pageNumber}`
                        : `Trang ${citation.pageNumber}`;
                    const quotesText = citation.quotes.join("\n---\n");

                    return (
                      <Popover key={idx}>
                        <PopoverTrigger className="flex h-7 min-w-0 max-w-[min(100%,260px)] items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold transition-all duration-200 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
                          <MapPin className="w-2.5 h-2.5 shrink-0 text-primary" />
                          <span className="truncate">{docDisplayName}</span>
                        </PopoverTrigger>
                        <PopoverContent>
                          <p className="pr-4 text-sm font-semibold leading-5 break-words">
                            {citation.documentName || (docId ? `Tài liệu #${docId}` : "Nguồn tài liệu")}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">Trang {citation.pageNumber}</p>
                          {quotesText && (
                            <blockquote className="mt-3 max-h-36 overflow-y-auto border-l-2 border-primary/40 pl-3 text-xs leading-5 text-muted-foreground whitespace-pre-wrap">
                              {quotesText}
                            </blockquote>
                          )}
                          <PopoverClose
                            render={<Button type="button" size="sm" className="mt-3 w-full" />}
                            onClick={() => onCitationClick(citation.pageNumber, docId)}
                          >
                            <FileText className="size-3.5" />
                            Mở trang trong PDF
                          </PopoverClose>
                        </PopoverContent>
                      </Popover>
                    );
                  })}
                </div>
              );
            })()}
        </div>
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.isPinned === nextProps.isPinned &&
    prevProps.pinPending === nextProps.pinPending &&
    prevProps.pinsAvailable === nextProps.pinsAvailable &&
    prevProps.onPin === nextProps.onPin &&
    prevProps.message === nextProps.message &&
    prevProps.copiedId === nextProps.copiedId &&
    prevProps.isAI === nextProps.isAI &&
    prevProps.isAiQuery === nextProps.isAiQuery &&
    prevProps.isSelf === nextProps.isSelf &&
    prevProps.isGroupStart === nextProps.isGroupStart &&
    prevProps.isGroupEnd === nextProps.isGroupEnd &&
    prevProps.onCitationClick === nextProps.onCitationClick &&
    prevProps.handleCopyText === nextProps.handleCopyText,
);

interface ChatContainerProps {
  messages: Message[];
  isHistoryLoading: boolean;
  hasHistoryError: boolean;
  onRetryHistory: () => void;
  pinnedIds?: ReadonlySet<number>;
  pendingPinIds?: ReadonlySet<number>;
  onPin?: (messageId: number, pinned: boolean) => void;
  pinsAvailable?: boolean;
  jumpToMessage?: { id: number; token: number } | null;
  onSendMessage: (text: string) => void;
  onSendGroupMessage?: (text: string) => void;
  isLoading: boolean;
  pendingAiChats?: PendingAiChat[];
  aiProgressAvailable?: boolean;
  onCitationClick: (pageNumber: number, documentId?: number) => void;
  selectedDocCount?: number;
  totalDocCount?: number;
  currentUserId?: number;
  typingUsers?: string[];
  onTyping?: (typing: boolean) => void;
  membersCount?: number;
  documents?: DocumentResponse[];
  selectedDocumentIds?: number[];
  onToggleDocument?: (id: number) => void;
  onToggleAllDocuments?: () => void;
  onOpenTrace?: (requestId: string) => void;
  traceAdmin?: boolean;
  ownPendingTrace?: string | null;
}

export const ChatContainer: React.FC<ChatContainerProps> = ({
  messages,
  isHistoryLoading,
  hasHistoryError,
  onRetryHistory,
  pinnedIds,
  pendingPinIds,
  onPin,
  pinsAvailable,
  jumpToMessage,
  onSendMessage,
  onSendGroupMessage,
  isLoading,
  pendingAiChats = [],
  aiProgressAvailable = true,
  onCitationClick,
  selectedDocCount = 0,
  totalDocCount = 0,
  currentUserId,
  typingUsers = [],
  onTyping,
  membersCount = 1,
  documents = [],
  selectedDocumentIds = [],
  onToggleDocument,
  onToggleAllDocuments,
  onOpenTrace,
  traceAdmin,
  ownPendingTrace,
}) => {
  const [inputValue, setInputValue] = useState("");
  const [mode, setMode] = useState<"ai" | "group">("ai");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showAiSuggestion, setShowAiSuggestion] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);
  const jumpingRef = useRef(!!jumpToMessage);
  const followLatestRef = useRef(true);
  const scrollFrameRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Xử lý gửi sự kiện typing khi người dùng gõ
  const handleTypingEvent = () => {
    if (!onTyping) return;
    onTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2500);
  };

  const handleStopTyping = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    onTyping?.(false);
  };

  // Kiểm tra điều kiện kích hoạt gợi ý @Mora
  const checkMentionTrigger = (value: string, selectionEnd: number | null) => {
    const cursorPos = selectionEnd !== null ? selectionEnd : value.length;
    const textBeforeCursor = value.slice(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z]*)$/);
    if (mentionMatch) {
      const query = mentionMatch[1].toLowerCase();
      if ("mora".startsWith(query) || "ai".startsWith(query)) {
        setShowAiSuggestion(true);
        return;
      }
    }
    setShowAiSuggestion(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInputValue(value);
    checkMentionTrigger(value, e.target.selectionStart);
    handleTypingEvent();
  };

  const handleInputClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    checkMentionTrigger(
      inputValue,
      (e.target as HTMLTextAreaElement).selectionStart,
    );
  };

  // Tự động hoàn thành @Mora khi người dùng chọn
  const handleSelectAiMention = () => {
    const input = inputRef.current;
    if (!input) {
      setInputValue("@Mora ");
      setShowAiSuggestion(false);
      return;
    }
    const cursorPos = input.selectionStart ?? inputValue.length;
    const textBeforeCursor = inputValue.slice(0, cursorPos);
    const textAfterCursor = inputValue.slice(cursorPos);

    const mentionMatch = textBeforeCursor.match(/(?:^|\s)@\w*$/);
    if (mentionMatch) {
      const matchIndex =
        mentionMatch.index! + (mentionMatch[0].startsWith(" ") ? 1 : 0);
      const newTextBefore = textBeforeCursor.slice(0, matchIndex) + "@Mora ";
      const newInputValue = newTextBefore + textAfterCursor;
      setInputValue(newInputValue);
      setShowAiSuggestion(false);

      setTimeout(() => {
        input.focus();
        const newCursorPos = newTextBefore.length;
        input.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
    } else {
      setInputValue("@Mora " + inputValue);
      setShowAiSuggestion(false);
      input.focus();
    }
  };

  // Helper kiểm tra tin nhắn có trigger hỏi AI không (@Mora hoặc @AI)
  const isAiTriggerMessage = (text: string) => {
    if (membersCount === 1) return true; // Luôn gọi AI nếu chỉ có 1 mình
    const lower = text.trim().toLowerCase();
    return lower.startsWith("@mora") || lower.startsWith("@ai");
  };

  // Gửi tin nhắn kích hoạt AI
  const handleSendToAi = () => {
    if (!inputValue.trim() || isLoading) return;
    handleStopTyping();
    setShowAiSuggestion(false);
    onSendMessage(inputValue.trim());
    setInputValue("");
  };

  // Gửi tin nhắn trao đổi nhóm (người-người)
  const handleSendToGroup = () => {
    if (!inputValue.trim()) return;
    handleStopTyping();
    setShowAiSuggestion(false);

    // Nếu người dùng gõ @Mora hoặc @AI ở đầu câu, tự động chuyển sang chế độ hỏi AI
    if (isAiTriggerMessage(inputValue)) {
      handleSendToAi();
      return;
    }

    if (onSendGroupMessage) {
      onSendGroupMessage(inputValue.trim());
    } else {
      onSendMessage(inputValue.trim());
    }
    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.shiftKey) return;
    // Xử lý khi popup gợi ý @Mora đang hiển thị
    if (showAiSuggestion) {
      if (e.key === "Tab") {
        e.preventDefault();
        handleSelectAiMention();
        return;
      }
      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
        const cursorPos = inputRef.current?.selectionStart ?? inputValue.length;
        const textBeforeCursor = inputValue.slice(0, cursorPos);
        const mentionMatch = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z]*)$/);
        // Nếu vừa gõ @ hoặc @m, @mo (chưa hoàn thiện câu hỏi dài), nhấn Enter sẽ tự động chọn @Mora
        if (mentionMatch && mentionMatch[1].length < 4) {
          e.preventDefault();
          handleSelectAiMention();
          return;
        }
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setShowAiSuggestion(false);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      if (e.ctrlKey || e.metaKey) {
        // Ctrl + Enter -> Hỏi AI
        e.preventDefault();
        handleSendToAi();
      } else {
        // Enter thuần -> Gửi tin nhắn nhóm hoặc hỏi AI nếu có @Mora / @AI
        e.preventDefault();
        if (mode === "ai" || isAiTriggerMessage(inputValue)) {
          handleSendToAi();
        } else if (onSendGroupMessage) {
          handleSendToGroup();
        } else {
          handleSendToAi();
        }
      }
    }
  };

  const handleCopyText = useCallback((id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Đã sao chép nội dung vào clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const container = messagesRef.current;
    if (!container?.clientHeight) return;
    followLatestRef.current = container.scrollHeight - container.scrollTop - container.clientHeight < 80;
  }, []);

  useEffect(() => {
    if (jumpingRef.current || !followLatestRef.current) return;
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = requestAnimationFrame(() => {
      const container = messagesRef.current;
      if (container?.clientHeight && followLatestRef.current) container.scrollTop = container.scrollHeight;
      scrollFrameRef.current = null;
    });
  }, [messages.length, pendingAiChats.length]);

  useEffect(() => () => {
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
  }, []);

  useEffect(() => {
    if (!jumpToMessage) return;
    const target = messagesRef.current?.querySelector<HTMLElement>(`[data-message-id="${jumpToMessage.id}"]`);
    if (!target) {
      toast.error("Tin nhắn này không còn trong hội thoại.");
      return;
    }
    jumpingRef.current = true;
    target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    target.classList.add("ring-2", "ring-primary/40", "rounded-xl");
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    const timer = setTimeout(() => {
      target.classList.remove("ring-2", "ring-primary/40", "rounded-xl");
      jumpingRef.current = false;
    }, 2000);
    return () => {
      clearTimeout(timer);
      target.classList.remove("ring-2", "ring-primary/40", "rounded-xl");
      jumpingRef.current = false;
    };
  }, [jumpToMessage]);

  const readyDocuments = documents.filter((doc) => doc.status === "READY");
  const scopeLabel =
    selectedDocCount === totalDocCount || selectedDocCount === 0
      ? "Tất cả tài liệu"
      : `${selectedDocCount} tài liệu`;
  const send = () =>
    mode === "ai" || membersCount === 1
      ? handleSendToAi()
      : handleSendToGroup();
  const aiSendPending = isLoading && (mode === "ai" || isAiTriggerMessage(inputValue));
  const persistedRequests = new Set(messages.map((message) => message.requestId));
  const ownTraceRequests = new Set(messages.filter(message =>
    message.sender === "user" && currentUserId != null && message.userId === currentUserId
  ).map(message => message.requestId));
  const progressLabels = {
    analyzing: "Đang phân tích câu hỏi…",
    retrieving: "Đang tìm trong tài liệu…",
    writing: "Đang soạn câu trả lời…",
    checking: "Đang kiểm tra căn cứ…",
    rewriting: "Đang soạn lại câu trả lời…",
    saving: "Đang hoàn tất câu trả lời…",
    completed: "",
    failed: "",
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 text-foreground">
      {/* Messages List */}
      <div ref={messagesRef} onScroll={handleMessagesScroll} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 @xl:px-8 @xl:py-10 flex flex-col w-full">
        {messages.length === 0 && pendingAiChats.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center">
            {hasHistoryError ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Không thể tải lịch sử trò chuyện.</p>
                <Button variant="outline" size="sm" onClick={onRetryHistory}>Thử lại</Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground" role="status">
                {isHistoryLoading ? "Đang tải lịch sử trò chuyện…" : "Bắt đầu cuộc trò chuyện của bạn."}
              </p>
            )}
          </div>
        ) : (
          messages.map((message, index) => {
            const isAI = message.sender === "assistant";
            const isAiQuery =
              getMessageKind(message, membersCount) === "AI_QUERY";
            const isGroupStart = !canGroupMessages(
              messages[index - 1],
              message,
              membersCount,
            );
            const isGroupEnd = !canGroupMessages(
              message,
              messages[index + 1],
              membersCount,
            );
            const isSelf = !!(
              currentUserId && message.userId === currentUserId
            );

            return (
              <div
                key={message.id}
                className={cn(
                  "w-full shrink-0",
                  index > 0 && (isGroupStart ? "mt-4" : "mt-1"),
                )}
              >
                <MemoizedMessageItem
                  message={message}
                  isPinned={pinnedIds?.has(message.id)}
                  pinPending={pendingPinIds?.has(message.id)}
                  pinsAvailable={pinsAvailable}
                  onPin={onPin}
                  isAI={isAI}
                  isAiQuery={isAiQuery}
                  isSelf={isSelf}
                  isGroupStart={isGroupStart}
                  isGroupEnd={isGroupEnd}
                  copiedId={copiedId}
                  onCitationClick={onCitationClick}
                  handleCopyText={handleCopyText}
                />
                {isAI && message.requestId && onOpenTrace && (traceAdmin || ownTraceRequests.has(message.requestId)) && (
                  <Button type="button" variant="ghost" size="sm" className="ml-9 mt-1 text-xs text-muted-foreground"
                    onClick={() => onOpenTrace(message.requestId!)}>Xem luồng AI</Button>
                )}
              </div>
            );
          })
        )}
        {pendingAiChats.map(({ requestId, stage, question, fullName }) => (
          <div key={requestId} className="mt-4 space-y-2">
            {question && !persistedRequests.has(requestId) && (
              <div className="flex flex-col items-end gap-1">
                {fullName && <span className="text-xs text-muted-foreground">{fullName}</span>}
                <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm">
                  {question}
                </p>
              </div>
            )}
            <MemoizedMessageItem
              message={{ id: -1, sender: "assistant", text: "", timestamp: "" }}
              isAI
              isAiQuery={false}
              isSelf={false}
              isGroupStart
              isGroupEnd
              copiedId={null}
              onCitationClick={onCitationClick}
              handleCopyText={handleCopyText}
              pendingStatus={aiProgressAvailable ? progressLabels[stage] : "Đang chờ câu trả lời…"}
            />
            {onOpenTrace && (traceAdmin || ownPendingTrace === requestId) && (
              <Button type="button" variant="ghost" size="sm" className="ml-9 text-xs text-muted-foreground"
                onClick={() => onOpenTrace(requestId)}>Xem luồng AI</Button>
            )}
          </div>
        ))}

      </div>

      <div className="w-full shrink-0 px-3 pb-3 pt-2 @xl:px-8 @xl:pb-5 [@media(max-height:400px)]:py-1">
        {typingUsers.length > 0 && (
          <p className="text-xs text-muted-foreground mb-2" role="status">
            {typingUsers.join(", ")} đang soạn tin nhắn...
          </p>
        )}
        <div className="relative rounded-xl border border-border bg-card p-2.5 shadow-sm focus-within:ring-2 focus-within:ring-ring/30">
          {showAiSuggestion && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSelectAiMention}
              className="absolute bottom-full left-0 mb-2 rounded-xl border border-border bg-popover shadow-lg p-3 text-sm text-primary"
            >
              @Mora · Trợ lý tài liệu{" "}
              <span className="text-xs text-muted-foreground ml-2">Tab ↵</span>
            </button>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1" aria-label="Chế độ gửi">
              <button
                type="button"
                aria-pressed={mode === "ai"}
                onClick={() => setMode("ai")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${mode === "ai" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                Hỏi Mora
              </button>
              {membersCount > 1 && (
                <button
                  type="button"
                  aria-pressed={mode === "group"}
                  onClick={() => setMode("group")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${mode === "group" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
                >
                  Trao đổi nhóm
                </button>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="flex items-center gap-1 text-xs text-muted-foreground p-1 rounded hover:bg-muted"
                aria-label="Chọn nguồn tài liệu"
              >
                <FileText className="size-3.5" />
                <span>Nguồn: {scopeLabel}</span>
                <ChevronDown className="size-3" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-72 max-w-[85vw] p-3 space-y-2"
              >
                <p className="text-xs text-muted-foreground">
                  Chọn tài liệu để hỏi Mora. Không chọn riêng sẽ dùng tất cả.
                </p>
                {!!readyDocuments.length && (
                  <button
                    type="button"
                    className="text-xs font-medium hover:underline"
                    onClick={onToggleAllDocuments}
                  >
                    {selectedDocumentIds.length === readyDocuments.length
                      ? "Bỏ chọn tất cả"
                      : "Chọn tất cả"}
                  </button>
                )}
                {!readyDocuments.length && (
                  <p className="text-sm text-muted-foreground">
                    Chưa có tài liệu sẵn sàng.
                  </p>
                )}
                {readyDocuments.map((doc) => (
                  <label
                    key={doc.id}
                    className="flex items-start gap-2 text-sm py-1 cursor-pointer"
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={selectedDocumentIds.includes(doc.id)}
                      onCheckedChange={() => onToggleDocument?.(doc.id)}
                    />
                    <span className="break-words min-w-0">{doc.name}</span>
                  </label>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-end gap-2">
            <Textarea
              ref={inputRef}
              value={inputValue}
              onChange={handleInputChange}
              onClick={handleInputClick}
              onKeyDown={handleKeyDown}
              aria-label={mode === "ai" ? "Câu hỏi cho Mora" : "Tin nhắn nhóm"}
              placeholder={
                mode === "ai"
                  ? "Bạn muốn hiểu điều gì từ tài liệu?"
                  : "Nhắn tin trao đổi với nhóm..."
              }
              rows={2}
              className="min-h-12 max-h-40 resize-none [@media(max-height:400px)]:min-h-8 [@media(max-height:400px)]:max-h-20 border-0 bg-transparent px-2.5 py-0 text-base shadow-none sm:text-sm focus-visible:ring-0 dark:bg-transparent"
            />
            <Button
              type="button"
              size="icon"
              aria-label={mode === "ai" ? "Gửi câu hỏi cho Mora" : "Gửi tin nhắn nhóm"}
              disabled={aiSendPending || !inputValue.trim()}
              onClick={send}
              className="size-8 shrink-0 rounded-lg"
            >
              <ArrowUp className="size-4" />
            </Button>
          </div>
        </div>
      </div>

    </div>
  );
};
