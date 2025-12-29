const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export type ChatMember = {
  id: string;
  conversation_id: string;
  user_id: string;
  role: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  user_role: string;
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export type ConversationSummary = {
  id: string;
  title: string | null;
  type: 'dm' | 'group' | 'project';
  project_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  members: ChatMember[];
  latestMessage?: ChatMessage | null;
};

export type ConversationDetail = ConversationSummary & {
  messages: ChatMessage[];
};

const withCredentials: RequestInit = {
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
  },
};

const baseUrl = API_BASE.replace(/\/$/, '');
export const CHAT_API_BASE = baseUrl;

async function parseError(response: Response): Promise<Error> {
  try {
    const payload = await response.json();
    const message = payload?.message ?? payload?.error ?? 'Request failed';
    return new Error(message);
  } catch (error) {
    const fallback = await response.text().catch(() => 'Request failed');
    return new Error(fallback || 'Request failed');
  }
}

export async function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
  const response = await fetch(`${baseUrl}/api/conversations`, {
    ...withCredentials,
    method: 'GET',
    signal,
  });

  if (!response.ok) {
    throw new Error('Failed to load conversations');
  }

  const payload = await response.json();
  const data = payload.data ?? payload.conversations ?? [];
  return Array.isArray(data) ? data : [];
}

export async function fetchConversationDetail(conversationId: string, signal?: AbortSignal): Promise<ConversationDetail> {
  const response = await fetch(`${baseUrl}/api/conversations/${conversationId}`, {
    ...withCredentials,
    method: 'GET',
    signal,
  });

  if (!response.ok) {
    throw new Error('Failed to load conversation');
  }

  const payload = await response.json();
  const data = payload.data ?? payload;
  return data as ConversationDetail;
}

export async function postMessage(conversationId: string, body: string): Promise<ChatMessage> {
  const response = await fetch(`${baseUrl}/api/conversations/${conversationId}/messages`, {
    ...withCredentials,
    method: 'POST',
    body: JSON.stringify({ body }),
  });

  if (!response.ok) {
    throw new Error('Unable to send message');
  }

  const payload = await response.json();
  return (payload.data ?? payload.message) as ChatMessage;
}

export async function createDirectConversation(userId: string): Promise<ConversationDetail> {
  const response = await fetch(`${baseUrl}/api/conversations`, {
    ...withCredentials,
    method: 'POST',
    body: JSON.stringify({ type: 'dm', members: [userId] }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const payload = await response.json();
  return (payload.data ?? payload) as ConversationDetail;
}

export async function createProjectConversation(projectId: string): Promise<ConversationDetail> {
  const response = await fetch(`${baseUrl}/api/conversations`, {
    ...withCredentials,
    method: 'POST',
    body: JSON.stringify({ type: 'project', projectId }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }

  const payload = await response.json();
  return (payload.data ?? payload) as ConversationDetail;
}

export async function fetchProjectConversation(projectId: string): Promise<ConversationDetail | null> {
  const response = await fetch(`${baseUrl}/api/projects/${projectId}/conversation`, {
    ...withCredentials,
    method: 'GET',
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error('Unable to fetch project conversation');
  }

  const payload = await response.json();
  return (payload.data ?? payload) as ConversationDetail;
}
