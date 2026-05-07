import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ReviewsSection } from "@/components/ReviewsSection";
import Colors from "@/constants/colors";
import { useRentals } from "@/context/RentalsContext";

const C = Colors.light;

interface StatCardProps {
  label: string;
  value: string | number;
  icon: string;
  color: string;
}

function StatCard({ label, value, icon, color }: StatCardProps) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Ionicons name={icon as any} size={20} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { currentUser, myListings, myRentals, updateUser, deleteListing } =
    useRentals();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState(currentUser.phone);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleSave = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateUser({ name, email, phone });
    setEditing(false);
  };

  const handleDeleteListing = (id: string, title: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Delete Listing",
      `Are you sure you want to delete "${title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteListing(id),
        },
      ]
    );
  };

  const initials = currentUser.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{currentUser.name}</Text>
          <Text style={styles.profileJoined}>
            Member since{" "}
            {new Date(currentUser.joinedAt).toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.ratingText}>{currentUser.rating} rating</Text>
          </View>
        </View>
        <Pressable
          onPress={() => {
            if (editing) {
              handleSave();
            } else {
              setEditing(true);
            }
          }}
          style={({ pressed }) => [
            styles.editButton,
            editing && styles.editButtonActive,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Ionicons
            name={editing ? "checkmark" : "pencil"}
            size={16}
            color={editing ? "#fff" : C.tint}
          />
        </Pressable>
      </View>

      <View style={styles.stats}>
        <StatCard
          label="Listings"
          value={myListings.length}
          icon="grid-outline"
          color={C.tint}
        />
        <StatCard
          label="Rentals"
          value={myRentals.length}
          icon="bag-handle-outline"
          color={C.success}
        />
        <StatCard
          label="Rating"
          value={currentUser.rating}
          icon="star-outline"
          color="#F59E0B"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Personal Info</Text>
        <View style={styles.infoCard}>
          <InfoRow
            icon="person-outline"
            label="Name"
            value={name}
            editing={editing}
            onChange={setName}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="mail-outline"
            label="Email"
            value={email}
            editing={editing}
            onChange={setEmail}
            keyboardType="email-address"
          />
          <View style={styles.divider} />
          <InfoRow
            icon="call-outline"
            label="Phone"
            value={phone}
            editing={editing}
            onChange={setPhone}
            keyboardType="phone-pad"
          />
        </View>
      </View>

      {myListings.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Listings</Text>
          <View style={styles.listingsCard}>
            {myListings.map((listing, index) => (
              <View key={listing.id}>
                {index > 0 && <View style={styles.divider} />}
                <View style={styles.listingRow}>
                  <View
                    style={[
                      styles.listingDot,
                      { backgroundColor: listing.imageColor },
                    ]}
                  />
                  <View style={styles.listingInfo}>
                    <Text style={styles.listingTitle} numberOfLines={1}>
                      {listing.title}
                    </Text>
                    <Text style={styles.listingPrice}>
                      ${listing.pricePerDay}/day
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      handleDeleteListing(listing.id, listing.title)
                    }
                    hitSlop={8}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={C.error}
                    />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <ReviewsSection
          userId={currentUser.id}
          showDistribution={false}
          maxCards={3}
        />
      </View>
    </ScrollView>
  );
}

interface InfoRowProps {
  icon: string;
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
}

function InfoRow({
  icon,
  label,
  value,
  editing,
  onChange,
  keyboardType = "default",
}: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as any} size={18} color={C.textSecondary} />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        {editing ? (
          <TextInput
            style={styles.infoInput}
            value={value}
            onChangeText={onChange}
            keyboardType={keyboardType}
            autoCapitalize={
              keyboardType === "email-address" ? "none" : "words"
            }
          />
        ) : (
          <Text style={styles.infoValue}>{value}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  content: {
    paddingHorizontal: 20,
    gap: 24,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingTop: 8,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  profileName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  profileJoined: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  editButtonActive: {
    backgroundColor: C.tint,
  },
  stats: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  infoCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  infoContent: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: C.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  infoInput: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.tint,
    padding: 0,
    borderBottomWidth: 1,
    borderBottomColor: C.tint,
  },
  divider: {
    height: 1,
    backgroundColor: C.separator,
    marginLeft: 44,
  },
  listingsCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  listingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  listingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  listingInfo: {
    flex: 1,
    gap: 2,
  },
  listingTitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  listingPrice: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
});
