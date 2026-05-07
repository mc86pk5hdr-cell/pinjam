import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useRentals } from "@/context/RentalsContext";

const C = Colors.light;

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

async function confirmBookingAndRecord(
  bookingId: string,
  addRental: ReturnType<typeof useRentals>["addRental"]
) {
  try {
    // 1. Mark the booking as confirmed in the DB
    const confirmRes = await fetch(`${API_BASE}/api/bookings/${bookingId}/confirm`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
    });
    if (!confirmRes.ok) return; // already confirmed or expired — still show result

    const booking = await confirmRes.json();

    // 2. Add a local rental record so the Rentals tab updates immediately
    const now = Date.now();
    addRental({
      bookingId: booking.id,
      listingId: booking.listingId,
      listingTitle: booking.listingTitle,
      listingColor: "#6366F1", // default color — will be overridden by listing data
      ownerId: booking.ownerId,
      ownerName: "Owner", // not stored on booking; rental card uses ownerId
      renterId: booking.renterId,
      startDate: new Date(booking.startDate).getTime(),
      endDate: new Date(booking.endDate).getTime(),
      totalPrice: parseFloat(booking.totalAmount),
      status: "active",
    });
  } catch {
    // Non-critical — payment was already processed; just log silently
  }
}

export default function PaymentResultScreen() {
  const { status, bookingId } = useLocalSearchParams<{
    status: string;
    bookingId: string;
  }>();
  const insets = useSafeAreaInsets();
  const { addRental } = useRentals();
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const confirmed = useRef(false);

  const isSuccess = status === "success";
  const isCancelled = status === "cancelled";

  useEffect(() => {
    if (isSuccess) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Confirm booking in DB and add local rental on payment success
  useEffect(() => {
    if (isSuccess && bookingId && !confirmed.current) {
      confirmed.current = true;
      confirmBookingAndRecord(bookingId, addRental);
    }
  }, [isSuccess, bookingId]);

  const handleViewRentals = () => {
    router.dismissAll();
    router.push("/(tabs)/rentals");
  };

  const handleRetry = () => {
    router.back();
  };

  const handleHome = () => {
    router.dismissAll();
    router.push("/(tabs)/");
  };

  const topPad = Platform.OS === "ios" ? insets.top : 16;
  const bottomPad = Platform.OS === "ios" ? insets.bottom : 16;

  const config = isSuccess
    ? {
        icon: "checkmark-circle" as const,
        iconColor: "#10B981",
        iconBg: "#ECFDF5",
        title: "Booking Confirmed!",
        subtitle: "Your payment was successful. Enjoy your rental!",
        primaryLabel: "View My Rentals",
        primaryAction: handleViewRentals,
        secondaryLabel: "Back to Explore",
        secondaryAction: handleHome,
      }
    : isCancelled
      ? {
          icon: "close-circle" as const,
          iconColor: "#F59E0B",
          iconBg: "#FFFBEB",
          title: "Payment Cancelled",
          subtitle: "You cancelled the payment. No charge was made.",
          primaryLabel: "Try Again",
          primaryAction: handleRetry,
          secondaryLabel: "Back to Explore",
          secondaryAction: handleHome,
        }
      : {
          icon: "alert-circle" as const,
          iconColor: "#EF4444",
          iconBg: "#FEF2F2",
          title: "Payment Declined",
          subtitle: "Your payment was not approved. Please check your card details and try again.",
          primaryLabel: "Try Again",
          primaryAction: handleRetry,
          secondaryLabel: "Back to Explore",
          secondaryAction: handleHome,
        };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 16 },
      ]}
    >
      <Animated.View
        style={[
          styles.card,
          { opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: config.iconBg }]}>
          <Ionicons name={config.icon} size={64} color={config.iconColor} />
        </View>

        <Text style={styles.title}>{config.title}</Text>
        <Text style={styles.subtitle}>{config.subtitle}</Text>

        {bookingId ? (
          <View style={styles.refRow}>
            <Text style={styles.refLabel}>Booking ref</Text>
            <Text style={styles.refValue}>{bookingId.toUpperCase()}</Text>
          </View>
        ) : null}
      </Animated.View>

      <View style={styles.actions}>
        <Pressable
          onPress={config.primaryAction}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: config.iconColor, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>{config.primaryLabel}</Text>
        </Pressable>

        <Pressable
          onPress={config.secondaryAction}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={styles.secondaryBtnText}>{config.secondaryLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  card: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: C.text,
    letterSpacing: -0.4,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 8,
  },
  refRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.card,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
    marginTop: 8,
  },
  refLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  refValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    letterSpacing: 0.5,
  },
  actions: {
    gap: 12,
  },
  primaryBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  secondaryBtn: {
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
});
