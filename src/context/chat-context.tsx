'use client';

import { createContext, useContext, useMemo, useState, useCallback, useEffect, useRef } from 'react';
import useSWR from 'swr';
import { io, Socket } from 'socket.io-client';
import {
  ConversationSummary,
  ConversationDetail,
  ChatMessage,
  fetchConversations,
  fetchConversationDetail,
  postMessage,
  createDirectConversation,
  createProjectConversation,
  CHAT_API_BASE,
} from '../lib/api/chat';

interface ChatContextShape {
  conversations: ConversationSummary[];
  conversationsLoading: boolean;
  conversationsError: string | null;
  refreshConversations: () => void;
  selectedConversationId: string | null;
  selectConversation: (conversationId: string | null) => void;
  conversationDetail: ConversationDetail | null;
  conversationLoading: boolean;
  conversationError: string | null;
  sendMessage: (body: string) => Promise<void>;
  startDirectConversation: (userId: string) => Promise<string>;
  startProjectConversation: (projectId: string) => Promise<string>;
}

const ChatContext = createContext<ChatContextShape | undefined>(undefined);

const conversationFetcher = () => fetchConversations();
const conversationDetailFetcher = (id: string) => fetchConversationDetail(id);

export function ChatProvider({
  children,
  initialConversationId = null,
}: {
  children: React.ReactNode;
  initialConversationId?: string | null;
}) {
  const { data, error, isLoading, mutate } = useSWR<ConversationSummary[]>(
    'conversations',
    conversationFetcher,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(initialConversationId ?? null);
  const socketRef = useRef<Socket | null>(null);
  const selectedConversationRef = useRef<string | null>(initialConversationId ?? null);
  const conversationsRef = useRef<ConversationSummary[]>(data ?? []);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedConversationId(initialConversationId);
    }
  }, [initialConversationId]);

  const {
    data: detail,
    error: detailError,
    isLoading: detailLoading,
    mutate: mutateDetail,
  } = useSWR<ConversationDetail | null>(
    selectedConversationId ? ['conversation', selectedConversationId] : null,
    () => (selectedConversationId ? conversationDetailFetcher(selectedConversationId) : null)
  );

  const refreshConversations = useCallback(() => {
    mutate();
  }, [mutate]);

  useEffect(() => {
    conversationsRef.current = data ?? [];
  }, [data]);

  useEffect(() => {
    selectedConversationRef.current = selectedConversationId;
  }, [selectedConversationId]);

  useEffect(() => {
    const socket = io(CHAT_API_BASE, {
      withCredentials: true,
      transports: ['websocket'],
    });

    socketRef.current = socket;

    const sortByUpdated = (items: ConversationSummary[]) =>
      [...items].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

    const handleConversationNew = (conversation: ConversationSummary) => {
      mutate((current) => {
        const list = current ? [...current] : [];
        const existingIndex = list.findIndex((item) => item.id === conversation.id);
        if (existingIndex >= 0) {
          list[existingIndex] = { ...list[existingIndex], ...conversation };
        } else {
          list.unshift(conversation);
        }
        return sortByUpdated(list);
      }, false);
      socket.emit('conversation:join', { conversationId: conversation.id });
    };

    const handleMessageUpdate = ({ conversationId, message }: { conversationId: string; message: ChatMessage }) => {
      const hasConversation = conversationsRef.current.some((conversation) => conversation.id === conversationId);
      if (!hasConversation) {
        mutate();
      }

      mutate((current) => {
        if (!current) return current;
        const list = current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                latestMessage: message,
                updated_at: message.created_at,
              }
            : conversation
        );
        return sortByUpdated(list);
      }, false);

      if (selectedConversationRef.current === conversationId) {
        mutateDetail((currentDetail) => {
          if (!currentDetail) return currentDetail;
          const alreadyExists = currentDetail.messages.some((existing) => existing.id === message.id);
          if (alreadyExists) {
            return currentDetail;
          }
          return {
            ...currentDetail,
            messages: [...currentDetail.messages, message],
          };
        }, false);
      }
    };

    socket.on('conversation:new', handleConversationNew);
    socket.on('message:new', handleMessageUpdate);
    socket.on('message:summary', handleMessageUpdate);

    return () => {
      socket.off('conversation:new', handleConversationNew);
      socket.off('message:new', handleMessageUpdate);
      socket.off('message:summary', handleMessageUpdate);
      socket.disconnect();
    };
  }, [mutate, mutateDetail]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !selectedConversationId) return;
    socket.emit('conversation:join', { conversationId: selectedConversationId });
    return () => {
      socket.emit('conversation:leave', { conversationId: selectedConversationId });
    };
  }, [selectedConversationId]);

  const selectConversation = useCallback(
    (conversationId: string | null) => {
      setSelectedConversationId(conversationId);
    },
    [setSelectedConversationId]
  );

  const sendMessage = useCallback(
    async (body: string) => {
      if (!selectedConversationId) return;
      const trimmed = body.trim();
      if (!trimmed) return;
      await postMessage(selectedConversationId, trimmed);
      mutateDetail();
      mutate();
    },
    [selectedConversationId, mutateDetail, mutate]
  );

  const startDirectConversation = useCallback(
    async (userId: string) => {
      const conversation = await createDirectConversation(userId);
      mutate();
      setSelectedConversationId(conversation.id);
      socketRef.current?.emit('conversation:join', { conversationId: conversation.id });
      return conversation.id;
    },
    [mutate]
  );

  const startProjectConversation = useCallback(
    async (projectId: string) => {
      const conversation = await createProjectConversation(projectId);
      mutate();
      setSelectedConversationId(conversation.id);
      socketRef.current?.emit('conversation:join', { conversationId: conversation.id });
      return conversation.id;
    },
    [mutate]
  );

  const value = useMemo<ChatContextShape>(
    () => ({
      conversations: data ?? [],
      conversationsLoading: isLoading,
      conversationsError: error instanceof Error ? error.message : null,
      refreshConversations,
      selectedConversationId,
      selectConversation,
      conversationDetail: detail ?? null,
      conversationLoading: detailLoading,
      conversationError: detailError instanceof Error ? detailError.message : null,
      sendMessage,
      startDirectConversation,
      startProjectConversation,
    }),
    [
      data,
      isLoading,
      error,
      refreshConversations,
      selectedConversationId,
      detail,
      detailLoading,
      detailError,
      sendMessage,
      startDirectConversation,
      startProjectConversation,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
