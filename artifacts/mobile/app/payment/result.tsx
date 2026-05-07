import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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

/**
 * Poll GET /api/bookings/:id until status leaves pending_payment
 * (confirmed | cancelled | expired) or until the timeout expires.
 * Returns the final booking object, or null on timeout.
 */
async function pollBookingConfirmation(
  bookingId: string,
  maxWaitMs = 30_000,
  intervalMs = 2_500
): Promise<Record<string, string> | null> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));
    try {
      const res = await fetch(`${API_BASE}/api/bookings/${bookingId}`);
      if (!res.ok) continue;
      const booking: Record<string, string> = await res.json();
      if (booking.status !== "pending_payment") return booking;
    } catch {
      // network hiccup — keep retrying
    }
  }
  return null;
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
  const [polling, setPolling] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Record<string, string> | null>(null);
  const pollingStarted = useRef(false);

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

  /**
   * On success: poll the server until CyberSource's server-to-server callback
   * has confirmed the booking, then register it locally in the Rentals context.
   * The booking is confirmed by the server's /api/payments/callback endpoint
   * (HMAC-verified), not by any client-side call.
   */
  useEffect(() => {
    if (!isSuccess || !bookingId || pollingStarted.current) return;
    pollingStarted.current = true;
    setPolling(true);

    pollBookingConfirmation(bookingId).then((booking) => {
      setPolling(false);
      if (!booking || booking.status !== "confirmed") return;
      setConfirmedBooking(booking);

      addRental({
        bookingId: booking.id,
        listingId: booking.listingId,
        listingTitle: booking.listingTitle,
        listingColor: "#6366F1",
        ownerId: booking.ownerId,
        ownerName: "Owner",
        renterId: booking.renterId,
        startDate: new Date(booking.startDate).getTime(),
        endDate: new Date(booking.endDate).getTime(),
        totalPrice: parseFloat(booking.totalAmount),
        status: "active",
      });
    });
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

        {isSuccess && polling && (
          <View style={styles.pollingRow}>
            <ActivityIndicator size="small" color={C.tint} />
            <Text style={styles.pollingText}>Verifying payment with bank...</Text>
          </View>
        )}

        {isSuccess && !polling && confirmedBooking && (
          <View style={styles.verifiedRow}>
            <Ionicons name="shield-checkmark" size={14} color="#10B981" />
            <Text style={styles.verifiedText}>Payment verified by bank</Text>
          </View>
        )}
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
  pollingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  pollingText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  verifiedText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#10B981",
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
