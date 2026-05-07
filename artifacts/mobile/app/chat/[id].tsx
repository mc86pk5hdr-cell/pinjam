import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { CURRENT_USER_ID, useRentals } from "@/context/RentalsContext";
import {
  type Message,
  formatTime,
  getMessages,
  markAsRead,
  sendMessage,
} from "@/lib/messaging";

const C = Colors.light;
const POLL_MS = 3000;

export default function ChatScreen() {
  const { id: conversationId, recipientName, listingTitle } =
    useLocalSearchParams<{
      id: string;
      recipientName: string;
      listingTitle?: string;
    }>();

  const insets = useSafeAreaInsets();
  const { currentUser } = useRentals();
  const userId = currentUser?.id ?? CURRENT_USER_ID;
  const userName = currentUser?.name ?? "You";

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestMsgIdRef = useRef<string | null>(null);

  const bottomPad = Platform.OS === "ios" ? insets.bottom : 8;

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;
    try {
      const data = await getMessages(conversationId);
      setMessages(data);

      // Scroll to bottom if new messages arrived
      const newestId = data[data.length - 1]?.id ?? null;
      if (newestId && newestId !== latestMsgIdRef.current) {
        latestMsgIdRef.current = newestId;
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
      }
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, [conversationId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchMessages();

      // Mark read on focus
      if (conversationId) {
        markAsRead(conversationId, userId).catch(() => {});
      }

      intervalRef.current = setInterval(() => {
        fetchMessages();
        if (conversationId) {
          markAsRead(conversationId, userId).catch(() => {});
        }
      }, POLL_MS);

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }, [fetchMessages, conversationId, userId])
  );

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || sending || !conversationId) return;

    setSending(true);
    setInputText("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Optimistic update
    const optimistic: Message = {
      id: `optimistic-${Date.now()}`,
      conversationId,
      senderId: userId,
      senderName: userName,
      text,
      isDeleted: false,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);

    try {
      await sendMessage(conversationId, {
        senderId: userId,
        senderName: userName,
        text,
      });
      // Refresh to replace optimistic message with real one
      await fetchMessages();
    } catch {
      // Remove optimistic message on failure
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setInputText(text);
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isMe = item.senderId === userId;
    const isOptimistic = item.id.startsWith("optimistic-");
    const prevItem = index > 0 ? messages[index - 1] : null;
    const showName = !isMe && prevItem?.senderId !== item.senderId;
    const showTimestamp =
      !prevItem ||
      new Date(item.createdAt).getTime() -
        new Date(prevItem.createdAt).getTime() >
        300000; // 5-min gap

    return (
      <View>
        {showTimestamp && (
          <View style={styles.timestampRow}>
            <Text style={styles.timestampText}>{formatTime(item.createdAt)}</Text>
          </View>
        )}
        <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
          {!isMe && (
            <View style={styles.msgAvatar}>
              <Text style={styles.msgAvatarText}>
                {(item.senderName?.[0] ?? "?").toUpperCase()}
              </Text>
            </View>
          )}
          <View
            style={[
              styles.bubble,
              isMe ? styles.bubbleMe : styles.bubbleThem,
              isOptimistic && { opacity: 0.6 },
            ]}
          >
            {showName && (
              <Text style={styles.bubbleSenderName}>{item.senderName}</Text>
            )}
            <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>
              {item.text}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="chevron-back" size={24} color={C.tint} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerName} numberOfLines={1}>
            {decodeURIComponent(recipientName ?? "Chat")}
          </Text>
          {listingTitle ? (
            <Text style={styles.headerSub} numberOfLines={1}>
              {decodeURIComponent(listingTitle)}
            </Text>
          ) : null}
        </View>

        <View style={{ width: 40 }} />
      </View>

      {/* ── Messages ── */}
      {loading ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={C.tint} />
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.emptyCenter}>
          <View style={styles.emptyBubble}>
            <Ionicons name="chatbubble-ellipses-outline" size={36} color={C.tint} />
          </View>
          <Text style={styles.emptyTitle}>Say hello!</Text>
          <Text style={styles.emptySubtitle}>
            This is the beginning of your conversation with{" "}
            {decodeURIComponent(recipientName ?? "this user")}.
          </Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />
      )}

      {/* ── Input bar ── */}
      <View style={[styles.inputBar, { paddingBottom: bottomPad }]}>
        <TextInput
          style={styles.input}
          placeholder="Type a message…"
          placeholderTextColor={C.textTertiary}
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={2000}
          returnKeyType="default"
          blurOnSubmit={false}
          editable={!sending}
        />
        <Pressable
          onPress={handleSend}
          disabled={!inputText.trim() || sending}
          style={({ pressed }) => [
            styles.sendBtn,
            (!inputText.trim() || sending) && styles.sendBtnDisabled,
            { opacity: pressed ? 0.8 : 1 },
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={18} color="#fff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.separator,
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  headerName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  headerSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  loadingCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 40,
  },
  emptyBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  messageList: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 2,
  },
  timestampRow: {
    alignItems: "center",
    marginVertical: 12,
  },
  timestampText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    backgroundColor: C.backgroundSecondary,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  msgRow: {
    flexDirection: "row",
    marginVertical: 2,
    alignItems: "flex-end",
    gap: 6,
  },
  msgRowLeft: {
    justifyContent: "flex-start",
  },
  msgRowRight: {
    justifyContent: "flex-end",
  },
  msgAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginBottom: 2,
  },
  msgAvatarText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
  },
  bubble: {
    maxWidth: "75%",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    gap: 2,
  },
  bubbleMe: {
    backgroundColor: C.tint,
    borderBottomRightRadius: 4,
  },
  bubbleThem: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  bubbleSenderName: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 2,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 20,
  },
  bubbleTextMe: {
    color: "#fff",
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: C.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.separator,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: C.inputBackground,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 10 : 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 8,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sendBtnDisabled: {
    backgroundColor: C.cardBorder,
  },
});
