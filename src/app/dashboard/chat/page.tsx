'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Paperclip, Send, Users, Plus, Loader2, MessageCircle, Folder, X } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../../context/auth-context';
import { ChatProvider, useChat } from '../../../context/chat-context';
import { useToast } from '../../../context/toast-context';
import type { ConversationSummary, ChatMessage, ChatMember } from '../../../lib/api/chat';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: 'numeric',
  }).format(date);
};

const getInitials = (value: string) => {
  return value
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
};

const getMemberName = (member?: Partial<ChatMember> | null) => {
  if (!member) return '';
  const composed = [member.first_name, member.last_name].filter(Boolean).join(' ').trim();
  if (composed) return composed;
  return member.email ?? '';
};

type MessageBubbleProps = {
  message: ChatMessage;
  sender?: ChatMember | null;
  isOwn: boolean;
};

const MessageBubble = ({ message, sender, isOwn }: MessageBubbleProps) => {
  const displayName = sender ? getMemberName(sender) || 'Teammate' : 'Teammate';
  const initials = getInitials(displayName || 'T');

  return (
    <div className={clsx('flex w-full gap-3 sm:gap-4', isOwn ? 'justify-end' : 'justify-start')}>
      {!isOwn && (
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/90 to-blue-600 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-blue-500/25">
          {initials}
        </div>
      )}

      <div className={clsx('flex max-w-[75%] flex-col space-y-1', isOwn && 'items-end text-right')}>
        {!isOwn && (
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            {displayName}
          </span>
        )}
        <div
          className={clsx(
            'rounded-2xl px-4 py-2 text-sm leading-relaxed shadow-lg transition',
            isOwn
              ? 'bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-500 text-white shadow-blue-500/30'
              : 'bg-white/90 text-slate-700 shadow-slate-900/10 backdrop-blur-sm'
          )}
        >
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        </div>
        <span className={clsx('text-[11px] uppercase tracking-wide text-slate-400', isOwn ? 'text-right' : 'text-left')}>
          {formatTimestamp(message.created_at)}
        </span>
      </div>

      {isOwn && (
        <div className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-blue-500/30 sm:flex">
          You
        </div>
      )}
    </div>
  );
};

const ConversationList = ({
  conversations,
  selectedId,
  onSelect,
  onStartNewChat,
  currentUserId,
}: {
  conversations: ConversationSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onStartNewChat: () => void;
  currentUserId: string | null;
}) => {
  return (
    <aside className="flex h-full w-full min-w-0 flex-col border-r border-slate-200 bg-white/80">
      <div className="flex items-center justify-between px-6 py-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-500">Inbox</p>
          <h2 className="text-xl font-semibold text-slate-900">Conversations</h2>
        </div>
        <button
          onClick={onStartNewChat}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {conversations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
            No conversations yet. Select a teammate to start collaborating.
          </div>
        ) : (
          <ul className="space-y-2">
            {conversations.map((conversation) => {
              const otherMembers = conversation.members.filter((member) => member.user_id !== currentUserId);
              const title =
                conversation.title ??
                (otherMembers.length
                  ? otherMembers.map((member) => getMemberName(member) || 'Teammate').join(', ')
                  : conversation.members.map((member) => getMemberName(member) || 'Teammate').join(', '));
              const lastMessage = conversation.latestMessage?.body?.trim() || 'No messages yet.';
              const previewTime = conversation.latestMessage?.created_at
                ? formatTimestamp(conversation.latestMessage.created_at)
                : null;
              const typeLabels: Record<ConversationSummary['type'], string> = {
                dm: 'Direct',
                group: 'Group',
                project: 'Project',
              };
              const typeAccent: Record<ConversationSummary['type'], string> = {
                dm: 'bg-emerald-100 text-emerald-600',
                group: 'bg-slate-100 text-slate-500',
                project: 'bg-amber-100 text-amber-600',
              };
              const previewAvatarSource = otherMembers[0]?.avatar_url;
              const initials = getInitials(title || 'C');
              return (
                <li key={conversation.id}>
                  <button
                    onClick={() => onSelect(conversation.id)}
                    className={clsx(
                      'group w-full rounded-2xl border border-transparent px-4 py-3 text-left transition',
                      selectedId === conversation.id
                        ? 'border-blue-200 bg-gradient-to-r from-blue-50 via-blue-50 to-white shadow-sm shadow-blue-100'
                        : 'hover:border-slate-200 hover:bg-white'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-100 via-blue-200 to-blue-100 text-sm font-semibold text-blue-700 shadow-inner">
                        {previewAvatarSource ? (
                          <img
                            src={previewAvatarSource}
                            alt={title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate text-sm font-semibold text-slate-800">{title}</p>
                          {previewTime ? (
                            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
                              {previewTime}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-slate-400">{lastMessage}</p>
                      </div>
                      <span
                        className={clsx(
                          'shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]',
                          typeAccent[conversation.type]
                        )}
                      >
                        {typeLabels[conversation.type]}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
};

type ProjectOption = {
  id: string;
  name: string;
  code?: string | null;
};

type TeammateOption = {
  userId: string;
  name: string;
  email: string;
  role: string;
};

const NewChatModal = ({
  open,
  onClose,
  loading,
  error,
  teammates,
  projects,
  onSelectTeammate,
  onSelectProject,
  actionPending,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  error: string | null;
  teammates: TeammateOption[];
  projects: ProjectOption[];
  onSelectTeammate: (userId: string) => Promise<void>;
  onSelectProject: (projectId: string) => Promise<void>;
  actionPending: boolean;
}) => {
  const [activeTab, setActiveTab] = useState<'dm' | 'project'>('dm');

  useEffect(() => {
    if (!open) {
      setActiveTab('dm');
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-500">Start a conversation</p>
            <h2 className="text-lg font-semibold text-slate-900">Spin up a new thread</h2>
          </div>
          <button
            className="rounded-full border border-slate-200 p-2 text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-200 px-6 py-3 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('dm')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-full px-3 py-1 transition',
              activeTab === 'dm'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            <MessageCircle className="h-3.5 w-3.5" /> Direct message
          </button>
          <button
            onClick={() => setActiveTab('project')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-full px-3 py-1 transition',
              activeTab === 'project'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            <Folder className="h-3.5 w-3.5" /> Project channel
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-500" /> Loading teammates…
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
              {error}
            </div>
          ) : activeTab === 'dm' ? (
            teammates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                No teammates available yet. Add members to a project to enable direct chats.
              </div>
            ) : (
              <ul className="space-y-2">
                {teammates.map((teammate) => (
                  <li key={teammate.userId}>
                    <button
                      disabled={actionPending}
                      onClick={() => onSelectTeammate(teammate.userId)}
                      className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{teammate.name}</p>
                        <p className="text-xs text-slate-500">{teammate.email}</p>
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {teammate.role}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
              No projects found. Create or join a project to launch a project channel.
            </div>
          ) : (
            <ul className="space-y-2">
              {projects.map((project) => (
                <li key={project.id}>
                  <button
                    disabled={actionPending}
                    onClick={() => onSelectProject(project.id)}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{project.name}</p>
                      {project.code ? (
                        <p className="text-xs uppercase tracking-wide text-slate-400">{project.code}</p>
                      ) : null}
                    </div>
                    <Folder className="h-4 w-4 text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

const Composer = ({ onSend, disabled }: { onSend: (value: string) => Promise<void>; disabled: boolean }) => {
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);

  const handleSend = async () => {
    if (!value.trim() || pending || disabled) return;
    setPending(true);
    try {
      await onSend(value.trim());
      setValue('');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex items-end gap-3 border-t border-slate-200 bg-white/95 px-6 py-5 shadow-inner">
      <button className="rounded-full border border-slate-200 bg-white/70 p-2 text-slate-500 transition hover:border-blue-300 hover:text-blue-600">
        <Paperclip className="h-4 w-4" />
      </button>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={2}
        placeholder="Type a message"
        className="flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 shadow-inner focus:border-blue-400 focus:outline-none"
      />
      <button
        onClick={handleSend}
        disabled={pending || disabled || !value.trim()}
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 transition hover:from-blue-600 hover:via-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:from-blue-400/70 disabled:via-blue-400/70 disabled:to-blue-400/70"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Send
      </button>
    </div>
  );
};

const MessagePanel = () => {
  const { user } = useAuth();
  const {
    conversationDetail,
    conversationLoading,
    conversationError,
    conversationsError,
    sendMessage,
  } = useChat();

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [conversationDetail?.messages]);

  const memberLookup = useMemo(() => {
    if (!conversationDetail) return new Map<string, ChatMember>();
    return new Map(conversationDetail.members.map((member) => [member.user_id, member]));
  }, [conversationDetail]);

  if (conversationLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
      </div>
    );
  }

  if (conversationError) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-rose-500">
        {conversationError}
      </div>
    );
  }

  if (!conversationDetail) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Users className="h-12 w-12 text-slate-300" />
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-800">Select a conversation</h2>
          <p className="text-sm text-slate-500">
            Choose a channel on the left to see history and collaborate in real-time.
          </p>
        </div>
      </div>
    );
  }

  const isMessageMine = (message: ChatMessage) => message.sender_id === user?.id;

  const peers = conversationDetail.members.filter((member) => member.user_id !== user?.id);
  const title =
    conversationDetail.title ||
    (peers.length
      ? peers.map((member) => getMemberName(member) || 'Teammate').join(', ')
      : conversationDetail.members.map((member) => getMemberName(member) || 'Teammate').join(', '));
  const avatarMembers = (peers.length ? peers : conversationDetail.members).slice(0, 3);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-slate-50/70">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white/85 px-6 py-5 shadow-sm backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-3">
            {avatarMembers.map((member) => {
              const name = getMemberName(member) || 'Teammate';
              const initials = getInitials(name || 'T');
              return member.avatar_url ? (
                <img
                  key={member.user_id}
                  src={member.avatar_url}
                  alt={name}
                  className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-sm"
                />
              ) : (
                <div
                  key={member.user_id}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-blue-500/70 to-blue-600 text-xs font-semibold uppercase tracking-wide text-white shadow-sm"
                >
                  {initials}
                </div>
              );
            })}
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em] text-blue-500">
              {conversationDetail.type === 'dm'
                ? 'Direct message'
                : conversationDetail.type === 'project'
                ? 'Project channel'
                : 'Group chat'}
            </span>
            <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
            <p className="text-xs text-slate-400">
              {peers.length
                ? `With ${peers.map((member) => getMemberName(member) || 'Teammate').join(', ')}`
                : 'Invite teammates to start collaborating'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-500 shadow-sm">
            {conversationDetail.members.length} member{conversationDetail.members.length === 1 ? '' : 's'}
          </span>
        </div>
      </header>

      <div
        ref={containerRef}
        className="flex flex-1 flex-col space-y-6 overflow-y-auto bg-gradient-to-b from-slate-100/90 via-white to-white px-6 py-6"
      >
        {conversationDetail.messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            sender={memberLookup.get(message.sender_id)}
            isOwn={isMessageMine(message)}
          />
        ))}
      </div>

      <Composer onSend={sendMessage} disabled={Boolean(conversationsError)} />
    </div>
  );
};

const ChatWorkspaceInner = () => {
  const {
    conversations,
    conversationsLoading,
    conversationsError,
    selectConversation,
    selectedConversationId,
    startDirectConversation,
    startProjectConversation,
  } = useChat();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [targetsLoading, setTargetsLoading] = useState(false);
  const [targetsError, setTargetsError] = useState<string | null>(null);
  const [teammates, setTeammates] = useState<TeammateOption[]>([]);
  const [projectOptions, setProjectOptions] = useState<ProjectOption[]>([]);
  const [targetsLoaded, setTargetsLoaded] = useState(false);
  const [actionPending, setActionPending] = useState(false);

  useEffect(() => {
    if (!selectedConversationId && conversations.length > 0) {
      selectConversation(conversations[0].id);
    }
  }, [selectedConversationId, conversations, selectConversation]);

  const loadTargets = useCallback(async () => {
    if (!user?.id) return;
    setTargetsLoading(true);
    setTargetsError(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects`, { credentials: 'include' });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to load projects');
      }
      const payload = await response.json();
      const projectData = Array.isArray(payload.data) ? payload.data : [];

      const teammateMap = new Map<string, TeammateOption>();
      const projectList: ProjectOption[] = [];

      await Promise.all(
        projectData
          .filter((project: any) => project?.id)
          .map(async (project: any) => {
            projectList.push({ id: project.id, name: project.name ?? 'Untitled project', code: project.code ?? null });
            try {
              const membersResponse = await fetch(`${API_BASE}/api/projects/${project.id}/members`, {
                credentials: 'include',
              });
              if (!membersResponse.ok) {
                return;
              }
              const membersPayload = await membersResponse.json();
              const members = Array.isArray(membersPayload.data) ? membersPayload.data : [];
              members.forEach((member: any) => {
                if (!member?.user_id || member.user_id === user.id) return;
                if (teammateMap.has(member.user_id)) return;
                const firstName = member.first_name ?? member.firstName ?? '';
                const lastName = member.last_name ?? member.lastName ?? '';
                const name = `${firstName} ${lastName}`.trim() || member.email || 'Teammate';
                teammateMap.set(member.user_id, {
                  userId: member.user_id,
                  name,
                  email: member.email ?? 'unknown@rsa.local',
                  role: member.user_role ?? member.role ?? 'member',
                });
              });
            } catch (memberError) {
              // swallow individual member fetch errors
            }
          })
      );

      setProjectOptions(projectList);
      setTeammates(Array.from(teammateMap.values()).sort((a, b) => a.name.localeCompare(b.name)));
      setTargetsLoaded(true);
    } catch (error) {
      console.error(error);
      setTargetsError(error instanceof Error ? error.message : 'Unable to load teammates');
    } finally {
      setTargetsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (newChatOpen && !targetsLoaded && !targetsLoading) {
      loadTargets();
    }
  }, [newChatOpen, targetsLoaded, targetsLoading, loadTargets]);

  const handleStartDirect = useCallback(
    async (userId: string) => {
      setActionPending(true);
      try {
        await startDirectConversation(userId);
        setNewChatOpen(false);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to start direct chat';
        console.error(message);
        setTargetsError(message);
        showToast({
          title: 'Unable to start direct chat',
          description: message,
          variant: 'error',
        });
      } finally {
        setActionPending(false);
      }
    },
    [startDirectConversation, showToast]
  );

  const handleStartProject = useCallback(
    async (projectId: string) => {
      setActionPending(true);
      try {
        await startProjectConversation(projectId);
        setNewChatOpen(false);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to start project chat';
        console.error(message);
        setTargetsError(message);
        showToast({
          title: 'Unable to start project chat',
          description: message,
          variant: 'error',
        });
      } finally {
        setActionPending(false);
      }
    },
    [startProjectConversation, showToast]
  );

  return (
    <>
      <div className="grid h-[calc(100vh-7rem)] grid-cols-1 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[320px_minmax(0,1fr)]">
        {conversationsLoading ? (
          <div className="flex items-center justify-center border-r border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
          </div>
        ) : conversationsError ? (
          <div className="flex items-center justify-center border-r border-slate-200 text-sm text-rose-500">
            {conversationsError}
          </div>
        ) : (
          <ConversationList
            conversations={conversations}
            selectedId={selectedConversationId}
            onSelect={selectConversation}
            onStartNewChat={() => {
              setTargetsError(null);
              setNewChatOpen(true);
            }}
            currentUserId={user?.id ?? null}
          />
        )}

        <MessagePanel />
      </div>

      <NewChatModal
        open={newChatOpen}
        onClose={() => {
          setNewChatOpen(false);
          setTargetsError(null);
        }}
        loading={targetsLoading && !targetsLoaded}
        error={targetsError}
        teammates={teammates}
        projects={projectOptions}
        onSelectTeammate={handleStartDirect}
        onSelectProject={handleStartProject}
        actionPending={actionPending}
      />
    </>
  );
};

export default function ChatPage() {
  return (
    <ChatProvider>
      <section className="space-y-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-500">Collaboration</span>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Team messages</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Stay aligned across squads with focused discussions, direct hand-offs, and project channels.
          </p>
        </div>

        <ChatWorkspaceInner />
      </section>
    </ChatProvider>
  );
}
