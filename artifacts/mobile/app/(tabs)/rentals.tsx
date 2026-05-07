import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RentalCard } from "@/components/RentalCard";
import Colors from "@/constants/colors";
import { CURRENT_USER_ID, useRentals } from "@/context/RentalsContext";
import { checkBookingEligibility } from "@/lib/reviews";

const C = Colors.light;

type Tab = "renting" | "lending";

/** A rental is review-eligible on the client side if it has a bookingId
 *  and the rental period has ended (regardless of local status label). */
function rentalPeriodEnded(endDate: number): boolean {
  return Date.now() > endDate;
}

export default function RentalsScreen() {
  const insets = useSafeAreaInsets();
  const { myRentals, currentUser } = useRentals();
  const [activeTab, setActiveTab] = useState<Tab>("renting");
  // Set of bookingIds for which the current user is eligible to leave a review
  const [eligibleBookings, setEligibleBookings] = useState<Set<string>>(new Set());

  const userId = currentUser?.id ?? CURRENT_USER_ID;

  // Re-check eligibility every time the screen comes into focus so the
  // "Leave a Review" CTA disappears immediately after a review is submitted.
  useFocusEffect(
    useCallback(() => {
      const reviewable = myRentals.filter(
        (r) =>
          !!r.bookingId &&
          rentalPeriodEnded(r.endDate) &&
          (r.renterId === userId || r.ownerId === userId)
      );
      if (reviewable.length === 0) {
        setEligibleBookings(new Set());
        return;
      }

      Promise.allSettled(
        reviewable.map((r) => checkBookingEligibility(r.bookingId!, userId))
      ).then((results) => {
        const eligible = new Set<string>();
        results.forEach((result, i) => {
          if (result.status === "fulfilled" && result.value.eligible === true) {
            eligible.add(reviewable[i].bookingId!);
          }
        });
        setEligibleBookings(eligible);
      });
    }, [myRentals, userId])
  );

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const rentingItems = myRentals.filter((r) => r.renterId === userId);
  const lendingRentals = myRentals.filter((r) => r.ownerId === userId);
  const displayItems = activeTab === "renting" ? rentingItems : lendingRentals;

  function reviewButton(rental: (typeof myRentals)[0]) {
    if (!rental.bookingId) return null;
    if (!rentalPeriodEnded(rental.endDate)) return null;
    if (!eligibleBookings.has(rental.bookingId)) return null;

    // For renting tab: reviewer = renter, reviewee = owner
    // For lending tab: reviewer = owner, reviewee = renter
    const revieweeName =
      activeTab === "renting" ? rental.ownerName : "Renter";

    return (
      <Pressable
        onPress={() =>
          router.push(
            `/review/${encodeURIComponent(rental.bookingId!)}?listingTitle=${encodeURIComponent(rental.listingTitle)}&revieweeName=${encodeURIComponent(revieweeName)}`
          )
        }
        style={({ pressed }) => [
          styles.reviewBtn,
          { opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Ionicons name="star-outline" size={15} color={C.tint} />
        <Text style={styles.reviewBtnText}>Leave a Review</Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Rentals</Text>
      </View>

      <View style={styles.tabs}>
        <Pressable
          onPress={() => setActiveTab("renting")}
          style={[styles.tab, activeTab === "renting" && styles.tabActive]}
        >
          <Ionicons
            name="bag-handle-outline"
            size={16}
            color={activeTab === "renting" ? C.tint : C.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "renting" && styles.tabTextActive,
            ]}
          >
            Renting
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab("lending")}
          style={[styles.tab, activeTab === "lending" && styles.tabActive]}
        >
          <Ionicons
            name="storefront-outline"
            size={16}
            color={activeTab === "lending" ? C.tint : C.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "lending" && styles.tabTextActive,
            ]}
          >
            Lending
          </Text>
        </Pressable>
      </View>

      {displayItems.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name={
              activeTab === "renting"
                ? "bag-handle-outline"
                : "storefront-outline"
            }
            size={52}
            color={C.textTertiary}
          />
          <Text style={styles.emptyTitle}>
            {activeTab === "renting" ? "No rentals yet" : "Nothing rented out"}
          </Text>
          <Text style={styles.emptyText}>
            {activeTab === "renting"
              ? "Browse items and start renting"
              : "List items and earn money"}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad + 100 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {displayItems.map((rental) => (
            <View key={rental.id}>
              <RentalCard rental={rental} type={activeTab} />
              {reviewButton(rental)}
            </View>
          ))}
        </ScrollView>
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
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
    letterSpacing: -0.5,
  },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: C.inputBackground,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: C.card,
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  tabTextActive: {
    color: C.tint,
    fontFamily: "Inter_600SemiBold",
  },
  list: {
    paddingHorizontal: 20,
  },
  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: -6,
    marginBottom: 12,
    paddingVertical: 10,
    backgroundColor: C.tintLight,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.tint + "30",
  },
  reviewBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 100,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
