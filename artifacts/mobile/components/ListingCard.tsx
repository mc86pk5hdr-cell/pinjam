import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { CATEGORY_COLORS, Listing } from "@/context/RentalsContext";
import { useRentals } from "@/context/RentalsContext";
import Colors from "@/constants/colors";
import { getImageUrl } from "@/lib/storage";

const C = Colors.light;

interface ListingCardProps {
  listing: Listing;
  compact?: boolean;
}

const CATEGORY_ICONS: Record<string, string> = {
  electronics: "camera",
  tools: "hammer",
  outdoors: "leaf",
  vehicles: "car",
  clothing: "shirt",
  furniture: "bed",
  sports: "bicycle",
  other: "cube",
};

export function ListingCard({ listing, compact = false }: ListingCardProps) {
  const { isSaved, toggleSaved } = useRentals();
  const saved = isSaved(listing.id);
  const iconName = CATEGORY_ICONS[listing.category] ?? "cube";

  const coverImage = listing.images?.find((img) => img.isCover) ?? listing.images?.[0];
  const coverUri = coverImage ? getImageUrl(coverImage.objectPath) : null;

  const handleSave = (e: any) => {
    e.stopPropagation();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleSaved(listing.id);
  };

  const handlePress = () => {
    router.push({ pathname: "/listing/[id]", params: { id: listing.id } });
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        { opacity: pressed ? 0.95 : 1 },
      ]}
    >
      <View
        style={[
          styles.imageContainer,
          compact && styles.imageContainerCompact,
          !coverUri && { backgroundColor: listing.imageColor + "18" },
        ]}
      >
        {coverUri ? (
          <Image
            source={{ uri: coverUri }}
            style={StyleSheet.absoluteFillObject}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[styles.iconBadge, { backgroundColor: listing.imageColor }]}
          >
            <Ionicons name={iconName as any} size={compact ? 22 : 28} color="#fff" />
          </View>
        )}

        {listing.status === "rented" && (
          <View style={styles.rentedBadge}>
            <Text style={styles.rentedText}>Rented</Text>
          </View>
        )}
        <Pressable onPress={handleSave} style={styles.saveButton} hitSlop={8}>
          <Ionicons
            name={saved ? "heart" : "heart-outline"}
            size={20}
            color={saved ? "#EF4444" : "#fff"}
          />
        </Pressable>
      </View>

      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {listing.title}
          </Text>
        </View>
        <Text style={styles.location} numberOfLines={1}>
          <Ionicons name="location-outline" size={12} color={C.textTertiary} />{" "}
          {listing.location}
        </Text>
        <View style={styles.footer}>
          <View style={styles.priceRow}>
            <Text style={styles.price}>${listing.pricePerDay}</Text>
            <Text style={styles.perDay}>/day</Text>
          </View>
          {listing.reviewCount > 0 && (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.rating}>
                {listing.rating.toFixed(1)}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  cardCompact: {
    flexDirection: "row",
    borderRadius: 12,
  },
  imageContainer: {
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  imageContainerCompact: {
    height: 90,
    width: 90,
    borderRadius: 12,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  rentedBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rentedText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  info: {
    padding: 12,
    gap: 4,
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  title: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    flex: 1,
  },
  location: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 2,
  },
  price: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  perDay: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  rating: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
});
