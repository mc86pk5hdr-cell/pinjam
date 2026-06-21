import { useEffect, useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { MessageCircle, Send, ChevronLeft, Loader2, Paperclip, MapPin, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { apiUrl, imageUrl, uploadFile } from "@/lib/api";
import { supabase } from "@/lib/supabase";

interface Participant {
  id: string;
  conversationId: string;
  userId: string;
  userName: string;
  lastReadAt: string | null;
  joinedAt: string;
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  attachmentPath: string | null;
  latitude: string | null;
  longitude: string | null;
  locationLabel: string | null;
  isDeleted: boolean;
  createdAt: string;
}

function messagePreview(msg: Message): string {
  if (msg.text) return msg.text;
  if (msg.attachmentPath) return "📷 Photo";
  if (msg.latitude != null && msg.longitude != null) return "📍 Location";
  return "";
}

interface Conversation {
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

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

const POLL_MS = 5000;

export default function MessagesPage() {
  const { user, profile } = useAuth();
  const [, navigate] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const initListingId = searchParams.get("listing");
  const initOwnerId = searchParams.get("owner");
  const initOwnerName = searchParams.get("ownerName");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [sharingLocation, setSharingLocation] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const msgPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const userId = user?.id ?? "";
  const userName = profile?.full_name ?? user?.email ?? "You";

  const fetchConversations = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(apiUrl(`/conversations?userId=${encodeURIComponent(userId)}`));
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
        setLoading(false);
      }
    } catch {}
  }, [userId]);

  const fetchMessages = useCallback(async (convId: string) => {
    try {
      const res = await fetch(apiUrl(`/conversations/${convId}/messages`));
      if (res.ok) {
        const data = await res.json();
        const msgs: Message[] = Array.isArray(data) ? data : [];
        setMessages([...msgs].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
      }
    } catch {}
  }, []);

  // Auto-start conversation from listing detail
  useEffect(() => {
    if (!userId || !initListingId || !initOwnerId || !initOwnerName) return;
    fetch(apiUrl("/conversations"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        initiatorId: userId,
        initiatorName: userName,
        recipientId: initOwnerId,
        recipientName: decodeURIComponent(initOwnerName),
        relatedListingId: initListingId,
      }),
    })
      .then((r) => r.json())
      .then((conv) => {
        setSelectedConvId(conv.id);
        fetchConversations();
      })
      .catch(() => {});
  }, [userId, initListingId, initOwnerId, initOwnerName, userName, fetchConversations]);

  useEffect(() => {
    fetchConversations();
    pollRef.current = setInterval(fetchConversations, POLL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchConversations]);

  useEffect(() => {
    if (!selectedConvId) return;
    setLoadingMsgs(true);
    fetchMessages(selectedConvId).then(() => setLoadingMsgs(false));
    msgPollRef.current = setInterval(() => fetchMessages(selectedConvId), POLL_MS);
    return () => { if (msgPollRef.current) clearInterval(msgPollRef.current); };
  }, [selectedConvId, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(
    async (payload: {
      text?: string;
      attachmentPath?: string;
      latitude?: number;
      longitude?: number;
      locationLabel?: string;
    }) => {
      if (!selectedConvId) return;
      const res = await fetch(apiUrl(`/conversations/${selectedConvId}/messages`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderId: userId, senderName: userName, ...payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Could not send message");
      }
      const msg = await res.json();
      setMessages((prev) => [...prev, msg]);
    },
    [selectedConvId, userId, userName]
  );

  const handleSend = async () => {
    if (!newMsg.trim() || !selectedConvId || sending) return;
    setSending(true);
    setActionError(null);
    const text = newMsg.trim();
    setNewMsg("");
    try {
      await sendMessage({ text });
    } catch (e: any) {
      setNewMsg(text);
      setActionError(e.message ?? "Could not send message");
    } finally {
      setSending(false);
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedConvId) return;
    if (!file.type.startsWith("image/")) {
      setActionError("Please choose an image file");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setActionError("Image must be smaller than 10MB");
      return;
    }
    setUploadingPhoto(true);
    setActionError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const objectPath = await uploadFile(file, session?.access_token ?? null);
      await sendMessage({ attachmentPath: objectPath });
    } catch (e: any) {
      setActionError(e.message ?? "Could not send photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleShareLocation = () => {
    if (!selectedConvId || sharingLocation) return;
    if (!("geolocation" in navigator)) {
      setActionError("Location is not supported on this device");
      return;
    }
    setSharingLocation(true);
    setActionError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await sendMessage({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        } catch (e: any) {
          setActionError(e.message ?? "Could not share location");
        } finally {
          setSharingLocation(false);
        }
      },
      (err) => {
        setSharingLocation(false);
        setActionError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Enable it to share your location."
            : "Could not get your location"
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const selectedConv = conversations.find((c) => c.id === selectedConvId);
  const otherParticipant = selectedConv?.participants.find((p) => p.userId !== userId);

  if (!user) {
    navigate("/auth/login?redirect=/messages");
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        <h1 className="text-2xl font-bold text-foreground mb-4">Messages</h1>

        <div className="bg-card border border-card-border rounded-2xl overflow-hidden flex" style={{ minHeight: "500px", maxHeight: "calc(100vh - 220px)" }}>
          {/* Conversation list */}
          <div className={`w-full md:w-80 border-r border-border flex flex-col flex-shrink-0 ${selectedConvId ? "hidden md:flex" : "flex"}`}>
            <div className="p-3 border-b border-border">
              <p className="text-sm font-medium text-muted-foreground">Conversations</p>
            </div>
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
                  <MessageCircle className="w-7 h-7 text-primary" />
                </div>
                <p className="text-sm font-medium text-foreground">No messages yet</p>
                <p className="text-xs text-muted-foreground">Message a seller from any listing page</p>
              </div>
            ) : (
              <div className="overflow-y-auto flex-1">
                {conversations.map((conv) => {
                  const other = conv.participants.find((p) => p.userId !== userId);
                  const initials = (other?.userName ?? "?").split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
                  const isSelected = conv.id === selectedConvId;
                  return (
                    <button
                      key={conv.id}
                      onClick={() => setSelectedConvId(conv.id)}
                      className={`w-full text-left px-4 py-3 flex gap-3 items-center border-b border-border transition-colors ${isSelected ? "bg-primary/10" : "hover:bg-muted"}`}
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/15 text-primary text-sm font-semibold flex items-center justify-center flex-shrink-0">
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className={`text-sm truncate ${conv.unreadCount > 0 ? "font-semibold" : "font-medium"}`}>
                            {other?.userName ?? "Unknown"}
                          </p>
                          <span className="text-xs text-muted-foreground flex-shrink-0 ml-1">
                            {conv.lastMessage ? formatTime(conv.lastMessage.createdAt) : formatTime(conv.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {conv.lastMessage
                            ? conv.lastMessage.senderId === userId
                              ? `You: ${messagePreview(conv.lastMessage)}`
                              : messagePreview(conv.lastMessage)
                            : conv.relatedListingTitle
                            ? `About: ${conv.relatedListingTitle}`
                            : "Start chatting"}
                        </p>
                      </div>
                      {conv.unreadCount > 0 && (
                        <div className="w-5 h-5 bg-primary rounded-full text-white text-xs flex items-center justify-center flex-shrink-0">
                          {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Chat thread */}
          <div className={`flex-1 flex flex-col ${!selectedConvId ? "hidden md:flex" : "flex"}`}>
            {!selectedConvId ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <MessageCircle className="w-12 h-12 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground">Select a conversation</p>
              </div>
            ) : (
              <>
                {/* Thread header */}
                <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                  <button onClick={() => setSelectedConvId(null)} className="md:hidden text-muted-foreground hover:text-foreground">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="w-8 h-8 rounded-full bg-primary/15 text-primary text-xs font-semibold flex items-center justify-center">
                    {(otherParticipant?.userName ?? "?").split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{otherParticipant?.userName ?? "User"}</p>
                    {selectedConv?.relatedListingTitle && (
                      <p className="text-xs text-muted-foreground">About: {selectedConv.relatedListingTitle}</p>
                    )}
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingMsgs ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                      No messages yet. Say hello!
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === userId;
                      const hasLocation =
                        msg.latitude != null && msg.longitude != null;
                      const mapsUrl = hasLocation
                        ? `https://www.google.com/maps/search/?api=1&query=${msg.latitude},${msg.longitude}`
                        : null;
                      return (
                        <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-xs px-3 py-2 rounded-2xl text-sm overflow-hidden ${
                              isMine
                                ? "bg-primary text-primary-foreground rounded-br-sm"
                                : "bg-muted text-foreground rounded-bl-sm"
                            }`}
                          >
                            {/* Photo attachment */}
                            {msg.attachmentPath && (
                              <a
                                href={imageUrl(msg.attachmentPath)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block -mx-3 -mt-2 mb-1"
                              >
                                <img
                                  src={imageUrl(msg.attachmentPath)}
                                  alt="Shared photo"
                                  className="w-56 max-w-full max-h-64 object-cover"
                                />
                              </a>
                            )}

                            {/* Shared location */}
                            {hasLocation && mapsUrl && (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 mb-1 ${
                                  isMine ? "bg-primary-foreground/15" : "bg-background"
                                }`}
                              >
                                <MapPin className="w-5 h-5 flex-shrink-0" />
                                <span className="min-w-0">
                                  <span className="block font-medium leading-tight">
                                    {msg.locationLabel ?? "Shared location"}
                                  </span>
                                  <span className="block text-xs opacity-80 underline">
                                    Open in Maps
                                  </span>
                                </span>
                              </a>
                            )}

                            {msg.text && <p>{msg.text}</p>}
                            <p className={`text-xs mt-1 ${isMine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                              {formatTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="px-4 py-3 border-t border-border">
                  {actionError && (
                    <p className="text-xs text-destructive mb-2">{actionError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoSelected}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      title="Send a photo"
                      className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl text-muted-foreground hover:text-primary hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Paperclip className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareLocation}
                      disabled={sharingLocation}
                      title="Share your location"
                      className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl text-muted-foreground hover:text-primary hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      {sharingLocation ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <MapPin className="w-5 h-5" />
                      )}
                    </button>
                    <input
                      type="text"
                      value={newMsg}
                      onChange={(e) => setNewMsg(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                      placeholder="Type a message…"
                      className="flex-1 text-sm px-3 py-2 rounded-xl border border-border bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                    />
                    <Button size="sm" onClick={handleSend} disabled={!newMsg.trim() || sending} className="px-3">
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
