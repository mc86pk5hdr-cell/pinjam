import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import {
  Category,
  CATEGORY_COLORS,
  ListingStatus,
  useRentals,
} from "@/context/RentalsContext";

const C = Colors.light;

const CATEGORIES: { key: Category; label: string; icon: string }[] = [
  { key: "electronics", label: "Electronics", icon: "camera" },
  { key: "tools", label: "Tools", icon: "hammer" },
  { key: "outdoors", label: "Outdoors", icon: "leaf" },
  { key: "vehicles", label: "Vehicles", icon: "car" },
  { key: "sports", label: "Sports", icon: "bicycle" },
  { key: "furniture", label: "Furniture", icon: "bed" },
  { key: "clothing", label: "Clothing", icon: "shirt" },
  { key: "other", label: "Other", icon: "cube" },
];

const STATUSES: { key: ListingStatus; label: string; icon: string; color: string }[] = [
  { key: "available", label: "Available", icon: "checkmark-circle-outline", color: C.success },
  { key: "rented", label: "Rented", icon: "time-outline", color: "#D97706" },
  { key: "pending", label: "Pending", icon: "hourglass-outline", color: C.textSecondary },
];

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { getListingById, updateListing } = useRentals();

  const listing = getListingById(id);

  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [category, setCategory] = useState<Category>(listing?.category ?? "other");
  const [price, setPrice] = useState(listing?.pricePerDay?.toString() ?? "");
  const [location, setLocation] = useState(listing?.location ?? "");
  const [status, setStatus] = useState<ListingStatus>(listing?.status ?? "available");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!listing) {
    return (
      <View style={styles.notFound}>
        <Ionicons name="search-outline" size={48} color={C.textTertiary} />
        <Text style={styles.notFoundText}>Listing not found</Text>
      </View>
    );
  }

  const isValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    price.length > 0 &&
    parseFloat(price) > 0 &&
    location.trim().length > 0;

  const handleSubmit = async () => {
    setError(null);
    if (!isValid) {
      setError("Please fill in all fields with valid values.");
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSubmitting(true);
    try {
      updateListing(id, {
        title: title.trim(),
        description: description.trim(),
        category,
        pricePerDay: parseFloat(price),
        location: location.trim(),
        status,
      });
      router.back();
    } catch {
      setError("Could not save changes. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      bottomOffset={16}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={C.text} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Edit Listing</Text>
          <View style={styles.adminBadge}>
            <Ionicons name="shield-checkmark" size={12} color="#fff" />
            <Text style={styles.adminBadgeText}>Admin</Text>
          </View>
        </View>
      </View>

      {/* Listing owner info */}
      <View style={styles.ownerInfo}>
        <Ionicons name="person-outline" size={14} color={C.textTertiary} />
        <Text style={styles.ownerInfoText}>
          Listed by <Text style={{ color: C.text, fontFamily: "Inter_600SemiBold" }}>{listing.ownerName}</Text>
        </Text>
      </View>

      {/* Error banner */}
      {error ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={16} color={C.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Item Name */}
      <View style={styles.section}>
        <Text style={styles.label}>Item Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Canon EOS R5 Camera"
          placeholderTextColor={C.textTertiary}
          value={title}
          onChangeText={(v) => { setTitle(v); setError(null); }}
          returnKeyType="next"
        />
      </View>

      {/* Description */}
      <View style={styles.section}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe your item, condition, what's included..."
          placeholderTextColor={C.textTertiary}
          value={description}
          onChangeText={(v) => { setDescription(v); setError(null); }}
          multiline
          numberOfLines={4}
          returnKeyType="next"
          textAlignVertical="top"
        />
      </View>

      {/* Category */}
      <View style={styles.section}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map((cat) => {
            const selected = category === cat.key;
            const color = CATEGORY_COLORS[cat.key];
            return (
              <Pressable
                key={cat.key}
                onPress={() => {
                  Haptics.selectionAsync();
                  setCategory(cat.key);
                }}
                style={({ pressed }) => [
                  styles.catCard,
                  selected && { backgroundColor: color + "15", borderColor: color },
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Ionicons
                  name={cat.icon as any}
                  size={20}
                  color={selected ? color : C.textSecondary}
                />
                <Text
                  style={[
                    styles.catLabel,
                    selected && { color, fontFamily: "Inter_600SemiBold" },
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Status */}
      <View style={styles.section}>
        <Text style={styles.label}>Status</Text>
        <View style={styles.statusRow}>
          {STATUSES.map((s) => {
            const selected = status === s.key;
            return (
              <Pressable
                key={s.key}
                onPress={() => {
                  Haptics.selectionAsync();
                  setStatus(s.key);
                }}
                style={({ pressed }) => [
                  styles.statusChip,
                  selected && { backgroundColor: s.color + "15", borderColor: s.color },
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Ionicons
                  name={s.icon as any}
                  size={16}
                  color={selected ? s.color : C.textSecondary}
                />
                <Text
                  style={[
                    styles.statusLabel,
                    selected && { color: s.color, fontFamily: "Inter_600SemiBold" },
                  ]}
                >
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Price */}
      <View style={styles.section}>
        <Text style={styles.label}>Price per Day ($)</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={C.textTertiary}
          value={price}
          onChangeText={(v) => { setPrice(v); setError(null); }}
          keyboardType="decimal-pad"
          returnKeyType="next"
        />
      </View>

      {/* Location */}
      <View style={styles.section}>
        <Text style={styles.label}>Location</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. San Francisco, CA"
          placeholderTextColor={C.textTertiary}
          value={location}
          onChangeText={(v) => { setLocation(v); setError(null); }}
          returnKeyType="done"
        />
      </View>

      {/* Save button */}
      <Pressable
        onPress={handleSubmit}
        disabled={submitting || !isValid}
        style={({ pressed }) => [
          styles.submitButton,
          (!isValid || submitting) && styles.submitButtonDisabled,
          { opacity: pressed ? 0.9 : 1 },
        ]}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
        )}
        <Text style={styles.submitText}>
          {submitting ? "Saving..." : "Save Changes"}
        </Text>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  content: {
    padding: 20,
    gap: 20,
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: C.background,
  },
  notFoundText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.tint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  adminBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  ownerInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  ownerInfoText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.error,
    lineHeight: 18,
  },
  section: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  input: {
    backgroundColor: C.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  textArea: {
    height: 100,
    paddingTop: 13,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
  },
  catLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
  },
  statusLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 4,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: C.textTertiary,
    shadowOpacity: 0,
  },
  submitText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
