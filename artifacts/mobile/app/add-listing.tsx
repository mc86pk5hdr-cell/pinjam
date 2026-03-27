import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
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

export default function AddListingScreen() {
  const insets = useSafeAreaInsets();
  const { addListing } = useRentals();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("electronics");
  const [price, setPrice] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    price.length > 0 &&
    parseFloat(price) > 0 &&
    location.trim().length > 0;

  const handleSubmit = () => {
    if (!isValid) {
      Alert.alert("Missing info", "Please fill in all fields.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSubmitting(true);
    setTimeout(() => {
      addListing({
        title: title.trim(),
        description: description.trim(),
        category,
        pricePerDay: parseFloat(price),
        location: location.trim(),
        imageColor: CATEGORY_COLORS[category],
        status: "available",
      });
      setSubmitting(false);
      router.back();
    }, 500);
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
      <View style={styles.section}>
        <Text style={styles.label}>Item Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Canon EOS R5 Camera"
          placeholderTextColor={C.textTertiary}
          value={title}
          onChangeText={setTitle}
          returnKeyType="next"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe your item, condition, what's included..."
          placeholderTextColor={C.textTertiary}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          returnKeyType="next"
          textAlignVertical="top"
        />
      </View>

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

      <View style={styles.section}>
        <Text style={styles.label}>Price per Day ($)</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={C.textTertiary}
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          returnKeyType="next"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Location</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. San Francisco, CA"
          placeholderTextColor={C.textTertiary}
          value={location}
          onChangeText={setLocation}
          returnKeyType="done"
        />
      </View>

      <Pressable
        onPress={handleSubmit}
        disabled={submitting || !isValid}
        style={({ pressed }) => [
          styles.submitButton,
          (!isValid || submitting) && styles.submitButtonDisabled,
          { opacity: pressed ? 0.9 : 1 },
        ]}
      >
        <Ionicons name="add-circle-outline" size={20} color="#fff" />
        <Text style={styles.submitText}>
          {submitting ? "Adding..." : "List Item"}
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
