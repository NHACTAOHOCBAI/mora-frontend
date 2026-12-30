import { useEffect, useRef, useState, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import type { AiProgressEvent, Message, TypingNotification } from '../types';
import { toast } from 'sonner';

interface UseSpaceSocketProps {
  spaceId?: number;
  notesOnly?: boolean;
  onNotesChanged?: (event?: { noteId: number; revision: number; kind: "metadata" | "content" | "deleted"; updateId?: string | null }) => void;
  onStateChanged?: (event: "connected" | "pins-changed" | "history-cleared") => void;
  onAiProgress?: (event: AiProgressEvent) => void;
  onMessageReceived?: (message: Message) => void;
  onTypingReceived?: (typingInfo: TypingNotification) => void;
}

export const useSpaceSocket = ({
  spaceId,
  notesOnly = false,
  onNotesChanged,
  onMessageReceived,
  onAiProgress,
  onTypingReceived,
  onStateChanged,
}: UseSpaceSocketProps) => {
  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef<Client | null>(null);
  const hasShownConnectionErrorRef = useRef(false);

  // Lưu callbacks vào ref để tránh re-subscribe không cần thiết khi callback thay đổi
  const onStateChangedRef = useRef(onStateChanged);
  useEffect(() => { onStateChangedRef.current = onStateChanged; }, [onStateChanged]);

  const onNotesChangedRef = useRef(onNotesChanged);
  useEffect(() => { onNotesChangedRef.current = onNotesChanged; }, [onNotesChanged]);

  const onAiProgressRef = useRef(onAiProgress);
  useEffect(() => { onAiProgressRef.current = onAiProgress; }, [onAiProgress]);

  const onMessageReceivedRef = useRef(onMessageReceived);
  const onTypingReceivedRef = useRef(onTypingReceived);

  useEffect(() => {
    onMessageReceivedRef.current = onMessageReceived;
  }, [onMessageReceived]);

  useEffect(() => {
    onTypingReceivedRef.current = onTypingReceived;
  }, [onTypingReceived]);

  useEffect(() => {
    if (!spaceId) return;

    const token = localStorage.getItem('token');
    const configuredApiUrl = import.meta.env.VITE_API_BASE_URL;
    const backendUrl = configuredApiUrl
      ? configuredApiUrl.replace(/\/api\/?$/, '')
      : 'http://localhost:8080';
    const socketBaseUrl = backendUrl.startsWith('/')
      ? window.location.origin
      : backendUrl;

    // Chuyển đổi http/https sang ws/wss cho native WebSocket
    const wsUrl = socketBaseUrl.replace(/^http/, 'ws') + '/ws';

    const client = new Client({
      brokerURL: wsUrl,
      connectHeaders: {
        Authorization: token ? `Bearer ${token}` : '',
      },
      reconnectDelay: 3000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      onConnect: () => {
        setIsConnected(true);
        hasShownConnectionErrorRef.current = false;

        if (notesOnly) {
          client.subscribe(`/topic/spaces/${spaceId}/notes`, (frame) => {
            try {
              const event = JSON.parse(frame.body);
              if (Number.isSafeInteger(event.noteId)) onNotesChangedRef.current?.(event);
            } catch (error) {
              console.error("[WebSocket] Invalid note event", error);
            }
          });
          onNotesChangedRef.current?.();
          return;
        }

        client.subscribe(`/topic/spaces/${spaceId}/pins`, (frame) => {
          try {
            const event = JSON.parse(frame.body);
            onStateChangedRef.current?.(event.historyCleared === true ? "history-cleared" : "pins-changed");
          } catch (error) {
            console.error("[WebSocket] Invalid pin event", error);
          }
        });

        // 1. Subscribe channel nhận tin nhắn
        client.subscribe(`/topic/spaces/${spaceId}/messages`, (stompMessage) => {
          try {
            const raw = JSON.parse(stompMessage.body);
            const msg: Message = {
              id: raw.id,
              requestId: raw.requestId,
              sender: raw.sender,
              messageType: raw.messageType,
              text: raw.text,
              userId: raw.userId,
              fullName: raw.fullName,
              userAvatar: raw.userAvatar,
              timestamp: raw.timestamp ? new Date(raw.timestamp) : new Date(),
              citations: raw.citations,
              selectedDocumentIds: raw.selectedDocumentIds,
            };
            onMessageReceivedRef.current?.(msg);
          } catch (e) {
            console.error('[WebSocket] Failed to parse message payload:', e);
          }
        });

        client.subscribe("/topic/spaces/" + spaceId + "/ai-progress", (frame) => {
          try {
            onAiProgressRef.current?.(JSON.parse(frame.body) as AiProgressEvent);
          } catch (error) {
            console.error("[WebSocket] Invalid AI progress event", error);
          }
        });

        // 2. Subscribe channel typing indicator
        client.subscribe(`/topic/spaces/${spaceId}/typing`, (stompMessage) => {
          try {
            const typingInfo: TypingNotification = JSON.parse(stompMessage.body);
            onTypingReceivedRef.current?.(typingInfo);
          } catch (e) {
            console.error('[WebSocket] Failed to parse typing payload:', e);
          }
        });
        onStateChangedRef.current?.("connected");
      },
      onDisconnect: () => {
        setIsConnected(false);
      },
      onStompError: (frame) => {
        console.error('[WebSocket STOMP error]:', frame.headers['message'], frame.body);
        setIsConnected(false);
        if (!notesOnly && !hasShownConnectionErrorRef.current) {
          hasShownConnectionErrorRef.current = true;
          toast.error('Không thể kết nối tính năng trò chuyện thời gian thực. Vui lòng thử lại sau.');
        }
      },
      onWebSocketClose: () => {
        setIsConnected(false);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      if (client.active) {
        client.deactivate();
      }
      setIsConnected(false);
    };
  }, [spaceId, notesOnly]);

  const sendTyping = useCallback(
    (typing: boolean) => {
      if (!spaceId || !clientRef.current || !clientRef.current.connected) return;

      try {
        clientRef.current.publish({
          destination: `/app/spaces/${spaceId}/typing`,
          body: JSON.stringify({ typing }),
        });
      } catch (e) {
        console.error('[WebSocket] Failed to send typing event:', e);
      }
    },
    [spaceId]
  );

  return {
    isConnected,
    sendTyping,
  };
};
