// Friends + customer-to-customer chat (backend: /api/friends, /api/chat).

export interface ChatPerson {
  id: number;
  name: string;
  username: string | null;
  image_url: string | null;
}

export interface Friend extends ChatPerson {
  friends_since: string | null;
}

export interface BlockedPerson extends ChatPerson {
  blocked_at: string | null;
}

export interface FriendRequest {
  id: number;
  user: ChatPerson;
  created_at: string | null;
}

export interface FriendsResponse {
  me: ChatPerson & { has_username: boolean; chat_banned: boolean };
  friends: Friend[];
  requests: { incoming: FriendRequest[]; outgoing: FriendRequest[] };
  blocked: BlockedPerson[];
}

export type FriendStatus = "self" | "friends" | "request_sent" | "request_received" | "none";

export interface LookupResult extends ChatPerson {
  status: FriendStatus;
}

export interface ChatProductCard {
  id: number;
  slug: string | null;
  name: string;
  image: string | null;
  price_before: number;
  price_after: number;
}

export type ChatMessageType = "text" | "product" | "image";

export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_id: number;
  type: ChatMessageType;
  body: string | null;
  product: ChatProductCard | null;
  image_url: string | null;
  created_at: string | null;
  /** Client-only: a message still on its way. */
  pending?: boolean;
}

export interface Conversation {
  id: number;
  user: ChatPerson | null;
  last_message: ChatMessage | null;
  last_message_at: string | null;
  other_read_id: number;
  unread_count?: number;
  can_message?: boolean;
}

export interface ChatConfig {
  realtime: {
    key: string;
    host: string;
    port: number;
    scheme: "http" | "https";
    auth_endpoint: string;
  } | null;
  poll_seconds: number;
  message_max_length: number;
  image_max_kb: number;
}

export interface ChatSummary {
  unread_messages: number;
  friend_requests: number;
  /** Carts friends sent me to pay, still waiting. */
  shared_carts?: number;
}

/** Events pushed on the customer's private channel. */
export type ChatEvent =
  | { type: "message.sent"; conversation_id: number; message: ChatMessage }
  | { type: "conversation.read"; conversation_id: number; read_id: number }
  | { type: "friend.request"; request_id: number; user: ChatPerson }
  | { type: "friend.accepted"; user: ChatPerson }
  // A request was declined or cancelled, or a friendship ended (unfriend or
  // block). No details on purpose: the page just reloads its lists.
  | { type: "friends.changed" }
  // A friend sent me their cart to pay.
  | { type: "cart.shared"; shared_cart_id: number; user: ChatPerson; items_count: number }
  // A shared cart changed on the other side: paid, declined, cancelled or an
  // item removed. The cart page just reloads.
  | { type: "cart.updated"; shared_cart_id: number; status?: string };
