const getBase = () => {
  const host = process.env.EXPO_PUBLIC_API_URL ?? "";
  return host.replace(/\/+$/, "");
};

export interface Participant {
  id: string;
  conversationId: string;
  userId: string;
  userName: string;
  lastReadAt: string | null;
  joinedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  relatedListingId: string | null;
  relatedListingTitle: string | null;
  relatedBookingId: string | null;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  lastMessage: Message | null;
  unreadCount: number;
}

export async function getConversations(userId: string): Promise<Conversation[]> {
  const res = await fetch(
    `${getBase()}/api/conversations?userId=${encodeURIComponent(userId)}`
  );
  if (!res.ok) throw new Error("Failed to load conversations");
  return res.json();
}

export async function getOrCreateConversation(body: {
  initiatorId: string;
  initiatorName: string;
  recipientId: string;
  recipientName: string;
  relatedListingId?: string;
  relatedListingTitle?: string;
  relatedBookingId?: string;
}): Promise<Conversation> {
  const res = await fetch(`${getBase()}/api/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed to start conversation");
  return res.json();
}

export async function getMessages(
  conversationId: string,
  limit = 60,
  before?: string
): Promise<Message[]> {
  const url = new URL(`${getBase()}/api/conversations/${conversationId}/messages`);
  url.searchParams.set("limit", String(limit));
  if (before) url.searchParams.set("before", before);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Failed to load messages");
  return res.json();
}

export async function sendMessage(
  conversationId: string,
  body: { senderId: string; senderName: string; text: string }
): Promise<Message> {
  const res = await fetch(
    `${getBase()}/api/conversations/${conversationId}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) throw new Error("Failed to send message");
  return res.json();
}

export async function markAsRead(
  conversationId: string,
  userId: string
): Promise<void> {
  await fetch(`${getBase()}/api/conversations/${conversationId}/read`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  } else {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
}
