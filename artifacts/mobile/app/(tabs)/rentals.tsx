import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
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
import { useRentals } from "@/context/RentalsContext";

const C = Colors.light;

type Tab = "renting" | "lending";

export default function RentalsScreen() {
  const insets = useSafeAreaInsets();
  const { myRentals, myListings } = useRentals();
  const [activeTab, setActiveTab] = useState<Tab>("renting");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const rentingItems = myRentals;

  const lendingRentals = myRentals.filter((r) => r.ownerId === "user_me");

  const displayItems = activeTab === "renting" ? rentingItems : lendingRentals;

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
            <RentalCard key={rental.id} rental={rental} type={activeTab} />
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
