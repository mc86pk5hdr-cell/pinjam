import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { Rental } from "@/context/RentalsContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface RentalCardProps {
  rental: Rental;
  type: "renting" | "lending";
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function RentalCard({ rental, type }: RentalCardProps) {
  const statusConfig = {
    active: { label: "Active", color: C.success, bg: "#ECFDF5" },
    completed: { label: "Completed", color: C.textSecondary, bg: C.backgroundSecondary },
    cancelled: { label: "Cancelled", color: C.error, bg: "#FEF2F2" },
  };
  const { label, color, bg } = statusConfig[rental.status];
  const days = Math.round(Math.abs(rental.endDate - rental.startDate) / 86400000);

  return (
    <View style={styles.card}>
      <View
        style={[styles.colorBar, { backgroundColor: rental.listingColor }]}
      />
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.title} numberOfLines={1}>
            {rental.listingTitle}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: bg }]}>
            <Text style={[styles.statusText, { color }]}>{label}</Text>
          </View>
        </View>
        <Text style={styles.person}>
          {type === "renting" ? "From " : "To "}
          <Text style={styles.personName}>
            {type === "renting" ? rental.ownerName : rental.renterId === "user_me" ? "You" : "Renter"}
          </Text>
        </Text>
        <View style={styles.details}>
          <View style={styles.detailItem}>
            <Ionicons name="calendar-outline" size={14} color={C.textSecondary} />
            <Text style={styles.detailText}>
              {formatDate(rental.startDate)} – {formatDate(rental.endDate)}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="time-outline" size={14} color={C.textSecondary} />
            <Text style={styles.detailText}>{days} day{days !== 1 ? "s" : ""}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="cash-outline" size={14} color={C.textSecondary} />
            <Text style={styles.detailText}>${rental.totalPrice}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
    flexDirection: "row",
    marginBottom: 12,
  },
  colorBar: {
    width: 4,
  },
  content: {
    flex: 1,
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  person: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  personName: {
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  details: {
    flexDirection: "row",
    gap: 14,
    marginTop: 2,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  detailText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
});
