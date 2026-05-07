import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WebView, { type WebViewNavigation } from "react-native-webview";

import Colors from "@/constants/colors";
import { getBooking } from "@workspace/api-client-react";

const C = Colors.light;

// Poll booking status to handle cases where the WebView callback
// arrives before or instead of the deep-link interception
async function pollBookingStatus(
  bookingId: string,
  maxAttempts = 8,
  delayMs = 1200
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, delayMs));
    try {
      const booking = await getBooking(bookingId);
      if (booking.status !== "pending_payment") return booking.status;
    } catch {
      // ignore transient errors, keep polling
    }
  }
  return "unknown";
}

export default function CheckoutScreen() {
  const { redirectUrl, bookingId } = useLocalSearchParams<{
    redirectUrl: string;
    bookingId: string;
  }>();

  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView>(null);

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [pageTitle, setPageTitle] = useState("Secure Checkout");
  const [isSecure, setIsSecure] = useState(true);
  const [handlingResult, setHandlingResult] = useState(false);

  const topPad = Platform.OS === "ios" ? insets.top : 0;

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace(
      `/payment/result?status=cancelled&bookingId=${encodeURIComponent(bookingId ?? "")}`
    );
  };

  // Called for every URL change inside the WebView
  const handleNavigationChange = (state: WebViewNavigation) => {
    const url = state.url ?? "";
    setIsSecure(url.startsWith("https://"));

    // Intercept deep-link redirects from our success/cancel pages
    if (url.startsWith("mobile://payment/result")) {
      try {
        // Parse the deep-link URL to extract query params
        // mobile://payment/result?status=success&bookingId=xxx
        const queryPart = url.split("?")[1] ?? "";
        const params = Object.fromEntries(
          queryPart.split("&").map((p) => {
            const [k, v] = p.split("=");
            return [k, decodeURIComponent(v ?? "")];
          })
        );
        const status = params.status ?? "unknown";
        const returnedBookingId = params.bookingId || bookingId || "";

        Haptics.notificationAsync(
          status === "success"
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Error
        );

        router.replace(
          `/payment/result?status=${status}&bookingId=${encodeURIComponent(returnedBookingId)}`
        );
      } catch {
        router.replace(
          `/payment/result?status=unknown&bookingId=${encodeURIComponent(bookingId ?? "")}`
        );
      }
      return false; // prevent WebView from loading the mobile:// URL
    }

    return true;
  };

  // If WebView reaches our receipt/cancel page (not via deep-link yet),
  // poll the server for the final booking status
  const handleLoadEnd = async (url: string) => {
    setLoading(false);

    const isReceiptPage =
      url.includes("/api/payments/receipt") ||
      url.includes("/api/payments/cancel-page");

    if (isReceiptPage && bookingId && !handlingResult) {
      setHandlingResult(true);
      const finalStatus = await pollBookingStatus(bookingId);

      if (finalStatus === "confirmed") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace(
          `/payment/result?status=success&bookingId=${encodeURIComponent(bookingId)}`
        );
      } else if (finalStatus === "cancelled" || finalStatus === "failed") {
        router.replace(
          `/payment/result?status=cancelled&bookingId=${encodeURIComponent(bookingId)}`
        );
      }
      // else let the HTML page handle it (it has a deep-link button)
    }
  };

  if (!redirectUrl) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Invalid checkout session.</Text>
        <Pressable onPress={() => router.back()} style={styles.errorBtn}>
          <Text style={styles.errorBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      {/* ── Header bar ── */}
      <View style={styles.header}>
        <Pressable
          onPress={handleCancel}
          hitSlop={12}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={22} color={C.text} />
        </Pressable>

        <View style={styles.urlPill}>
          <Ionicons
            name={isSecure ? "lock-closed" : "lock-open"}
            size={11}
            color={isSecure ? "#10B981" : "#F59E0B"}
          />
          <Text style={styles.urlText} numberOfLines={1}>
            {pageTitle}
          </Text>
        </View>

        {/* Spacer to balance the close button */}
        <View style={{ width: 36 }} />
      </View>

      {/* ── Progress bar ── */}
      {loading && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
        </View>
      )}

      {/* ── WebView ── */}
      <WebView
        ref={webViewRef}
        source={{ uri: redirectUrl }}
        style={styles.webview}
        onLoadStart={() => setLoading(true)}
        onLoadProgress={({ nativeEvent }) =>
          setProgress(nativeEvent.progress)
        }
        onLoadEnd={({ nativeEvent }) => handleLoadEnd(nativeEvent.url)}
        onNavigationStateChange={handleNavigationChange}
        onShouldStartLoadWithRequest={(request) => {
          const url = request.url ?? "";
          // Block deep-link URLs — handle them ourselves
          if (url.startsWith("mobile://")) {
            handleNavigationChange({ url } as WebViewNavigation);
            return false;
          }
          return true;
        }}
        onError={() => setLoading(false)}
        originWhitelist={["https://*", "http://*", "mobile://*"]}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={false}
        // Allow Cybersource's hosted page to display correctly
        mixedContentMode="compatibility"
        userAgent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
      />

      {/* ── Full-screen loading overlay (initial load only) ── */}
      {loading && progress < 0.3 && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={C.tint} />
            <Text style={styles.loadingTitle}>Connecting to secure checkout</Text>
            <Text style={styles.loadingSubtitle}>
              Powered by Cybersource · Visa / Mastercard
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.light.separator,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  urlPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.light.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flex: 1,
    marginHorizontal: 10,
  },
  urlText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    flex: 1,
    textAlign: "center",
  },
  progressTrack: {
    height: 2,
    backgroundColor: Colors.light.cardBorder,
  },
  progressBar: {
    height: 2,
    backgroundColor: Colors.light.tint,
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  loadingCard: {
    alignItems: "center",
    gap: 14,
    padding: 32,
  },
  loadingTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    textAlign: "center",
  },
  loadingSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
    textAlign: "center",
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
    backgroundColor: Colors.light.background,
  },
  errorText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  errorBtn: {
    backgroundColor: Colors.light.tint,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  errorBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
