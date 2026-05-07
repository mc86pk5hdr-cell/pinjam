import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { CURRENT_USER_ID, useRentals } from "@/context/RentalsContext";
import {
  type Conversation,
  formatTime,
  getConversations,
} from "@/lib/messaging";

const C = Colors.light;
const POLL_MS = 3500;

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { currentUser } = useRentals();
  const userId = currentUser?.id ?? CURRENT_USER_ID;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const fetchConversations = useCallback(async () => {
    try {
      const data = await getConversations(userId);
      setConversations(data);
      setError(null);
    } catch {
      setError("Could not load messages");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchConversations();
      intervalRef.current = setInterval(fetchConversations, POLL_MS);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }, [fetchConversations])
  );

  const handleOpen = (conv: Conversation) => {
    const otherParticipant = conv.participants.find((p) => p.userId !== userId);
    router.push(
      `/chat/${conv.id}?recipientName=${encodeURIComponent(
        otherParticipant?.userName ?? "User"
      )}&listingTitle=${encodeURIComponent(conv.relatedListingTitle ?? "")}`
    );
  };

  const renderItem = ({ item }: { item: Conversation }) => {
    const other = item.participants.find((p) => p.userId !== userId);
    const initials = (other?.userName ?? "?")
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
    const hasUnread = item.unreadCount > 0;

    return (
      <Pressable
        style={({ pressed }) => [styles.convItem, { opacity: pressed ? 0.7 : 1 }]}
        onPress={() => handleOpen(item)}
      >
        {/* Avatar */}
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        {/* Content */}
        <View style={styles.convContent}>
          <View style={styles.convHeader}>
            <Text style={[styles.convName, hasUnread && styles.convNameBold]} numberOfLines={1}>
              {other?.userName ?? "Unknown"}
            </Text>
            <Text style={[styles.convTime, hasUnread && { color: C.tint }]}>
              {item.lastMessage ? formatTime(item.lastMessage.createdAt) : formatTime(item.createdAt)}
            </Text>
          </View>

          <View style={styles.convFooter}>
            <Text style={[styles.convPreview, hasUnread && styles.convPreviewBold]} numberOfLines={1}>
              {item.lastMessage
                ? item.lastMessage.senderId === userId
                  ? `You: ${item.lastMessage.text}`
                  : item.lastMessage.text
                : item.relatedListingTitle
                  ? `About: ${item.relatedListingTitle}`
                  : "Start chatting"}
            </Text>
            {hasUnread && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {item.unreadCount > 99 ? "99+" : item.unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
      </View>

      {loading && conversations.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.tint} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color={C.textTertiary} />
          <Text style={styles.emptyText}>{error}</Text>
          <Pressable onPress={fetchConversations} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <Ionicons name="chatbubbles-outline" size={40} color={C.tint} />
          </View>
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptySubtitle}>
            Tap "Message Seller" on any listing to start a conversation.
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={{ paddingBottom: bottomPad + 16 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingTop: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.separator,
    backgroundColor: C.background,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 40,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
  retryBtn: {
    backgroundColor: C.tint,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  retryText: {
    color: "#fff",
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
  },
  convItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: C.card,
    gap: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  convContent: {
    flex: 1,
    gap: 4,
  },
  convHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  convName: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
    flex: 1,
  },
  convNameBold: {
    fontFamily: "Inter_700Bold",
  },
  convTime: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    flexShrink: 0,
  },
  convFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  convPreview: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    flex: 1,
  },
  convPreviewBold: {
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.separator,
    marginLeft: 78,
  },
});
