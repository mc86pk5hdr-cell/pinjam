import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { CURRENT_USER_ID, useRentals } from "@/context/RentalsContext";
import { submitReview } from "@/lib/reviews";

const C = Colors.light;

const SUB_RATINGS = [
  { key: "communicationRating", label: "Communication" },
  { key: "accuracyRating", label: "Accuracy" },
  { key: "punctualityRating", label: "Punctuality" },
  { key: "cleanlinessRating", label: "Cleanliness" },
] as const;

function StarPicker({
  value,
  onChange,
  size = 36,
}: {
  value: number;
  onChange: (n: number) => void;
  size?: number;
}) {
  return (
    <View style={starStyles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => {
            Haptics.selectionAsync();
            onChange(n);
          }}
          hitSlop={6}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Ionicons
            name={n <= value ? "star" : "star-outline"}
            size={size}
            color={n <= value ? "#F59E0B" : C.cardBorder}
          />
        </Pressable>
      ))}
    </View>
  );
}

const starStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
  },
});

export default function ReviewScreen() {
  const { listingId, listingTitle, revieweeId, revieweeName, ownerName } =
    useLocalSearchParams<{
      listingId: string;
      listingTitle: string;
      revieweeId: string;
      revieweeName: string;
      ownerName?: string;
    }>();

  const insets = useSafeAreaInsets();
  const { currentUser } = useRentals();
  const userId = currentUser?.id ?? CURRENT_USER_ID;
  const userName = currentUser?.name ?? "Guest";

  const [rating, setRating] = useState(0);
  const [subRatings, setSubRatings] = useState<Record<string, number>>({});
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const successScale = useRef(new Animated.Value(0.4)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;

  const bottomPad = Platform.OS === "ios" ? insets.bottom : 16;

  const handleSubmit = async () => {
    if (rating === 0) {
      setError("Please select a star rating.");
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      await submitReview({
        listingId: listingId ?? "",
        listingTitle: listingTitle ?? "",
        reviewerId: userId,
        reviewerName: userName,
        revieweeId: revieweeId ?? "",
        revieweeName: revieweeName ?? ownerName ?? "Owner",
        reviewerRole: "renter",
        rating,
        communicationRating: subRatings.communicationRating,
        accuracyRating: subRatings.accuracyRating,
        punctualityRating: subRatings.punctualityRating,
        cleanlinessRating: subRatings.cleanlinessRating,
        reviewText: reviewText.trim() || undefined,
      });

      setSuccess(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      Animated.parallel([
        Animated.spring(successScale, {
          toValue: 1,
          friction: 5,
          tension: 80,
          useNativeDriver: true,
        }),
        Animated.timing(successOpacity, {
          toValue: 1,
          duration: 250,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        router.back();
      }, 1800);
    } catch (err: any) {
      setError(err?.message ?? "Could not submit review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <View style={[styles.successOverlay, { paddingTop: insets.top }]}>
        <Animated.View
          style={[
            styles.successCard,
            { transform: [{ scale: successScale }], opacity: successOpacity },
          ]}
        >
          <View style={styles.successIconRing}>
            <Ionicons name="checkmark" size={48} color="#fff" />
          </View>
          <Text style={styles.successTitle}>Review Submitted!</Text>
          <Text style={styles.successSub}>
            Thanks for your feedback on {listingTitle ?? "this item"}.
          </Text>
          <View style={styles.successStars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Ionicons
                key={n}
                name={n <= rating ? "star" : "star-outline"}
                size={22}
                color={n <= rating ? "#F59E0B" : C.cardBorder}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name="close" size={24} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Leave a Review</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Listing info */}
        <View style={styles.listingChip}>
          <Ionicons name="bag-handle-outline" size={16} color={C.tint} />
          <Text style={styles.listingChipText} numberOfLines={1}>
            {listingTitle ?? "Rental"}
          </Text>
        </View>

        {/* Main star rating */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Overall Rating</Text>
          <Text style={styles.ratingHint}>
            {rating === 0
              ? "Tap a star to rate"
              : ["", "Poor", "Fair", "Good", "Great", "Excellent"][rating]}
          </Text>
          <StarPicker value={rating} onChange={setRating} size={44} />
        </View>

        {/* Sub-ratings */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Detailed Ratings (optional)</Text>
          {SUB_RATINGS.map(({ key, label }) => (
            <View key={key} style={styles.subRatingRow}>
              <Text style={styles.subRatingLabel}>{label}</Text>
              <StarPicker
                value={subRatings[key] ?? 0}
                onChange={(n) =>
                  setSubRatings((prev) => ({ ...prev, [key]: n }))
                }
                size={22}
              />
            </View>
          ))}
        </View>

        {/* Review text */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Your Review (optional)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Share your experience with this item and owner…"
            placeholderTextColor={C.textTertiary}
            value={reviewText}
            onChangeText={setReviewText}
            multiline
            maxLength={1000}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{reviewText.length}/1000</Text>
        </View>

        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={C.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={submitting || rating === 0}
          style={({ pressed }) => [
            styles.submitBtn,
            (submitting || rating === 0) && styles.submitBtnDisabled,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Submit Review</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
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
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.separator,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  listingChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: C.tintLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  listingChipText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
    maxWidth: 240,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  ratingHint: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
    minHeight: 30,
  },
  subRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  subRatingLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  textInput: {
    minHeight: 100,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 22,
  },
  charCount: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    textAlign: "right",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.error,
    flex: 1,
  },
  submitBtn: {
    backgroundColor: C.tint,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnDisabled: {
    backgroundColor: C.cardBorder,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  successOverlay: {
    flex: 1,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  successCard: {
    alignItems: "center",
    gap: 16,
  },
  successIconRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.success,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  successTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  successSub: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  successStars: {
    flexDirection: "row",
    gap: 4,
    marginTop: 4,
  },
});
