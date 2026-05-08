import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ImagePickerGrid, type ImageItem } from "@/components/ImagePickerGrid";
import Colors from "@/constants/colors";
import {
  Category,
  CATEGORY_COLORS,
  useRentals,
} from "@/context/RentalsContext";
import { saveListingImages } from "@/lib/storage";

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
  const [images, setImages] = useState<ImageItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showImageError, setShowImageError] = useState(false);

  const isUploading = images.some((img) => img.uploading);
  const hasUploadErrors = images.some((img) => img.error);
  const readyImages = images.filter((img) => img.objectPath && !img.error);

  const fieldsValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    price.length > 0 &&
    parseFloat(price) > 0 &&
    location.trim().length > 0;

  const isValid = fieldsValid && readyImages.length >= 1 && !isUploading;

  const handleImagesChange = (next: ImageItem[]) => {
    setImages(next);
    if (next.some((img) => img.objectPath)) setShowImageError(false);
  };

  const handleSubmit = async () => {
    if (!fieldsValid) {
      Alert.alert("Missing info", "Please fill in all fields.");
      return;
    }
    if (readyImages.length === 0) {
      setShowImageError(true);
      return;
    }
    if (isUploading) {
      Alert.alert("Please wait", "Images are still uploading.");
      return;
    }
    if (hasUploadErrors) {
      Alert.alert(
        "Upload errors",
        "Some images failed to upload. Remove them and try again."
      );
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSubmitting(true);

    try {
      const listingImages = readyImages.map((img, idx) => ({
        objectPath: img.objectPath!,
        sortOrder: idx,
        isCover: img.isCover,
      }));

      const listingId = addListing({
        title: title.trim(),
        description: description.trim(),
        category,
        pricePerDay: parseFloat(price),
        location: location.trim(),
        imageColor: CATEGORY_COLORS[category],
        images: listingImages,
        status: "available",
      });

      await saveListingImages(listingId, listingImages).catch(() => {});

      router.back();
    } catch {
      Alert.alert("Error", "Could not save your listing. Please try again.");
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
      {/* Photos */}
      <View style={styles.section}>
        <ImagePickerGrid onChange={handleImagesChange} />
        {showImageError && readyImages.length === 0 && (
          <Text style={styles.fieldError}>
            At least 1 photo is required to list your item.
          </Text>
        )}
      </View>

      {/* Item Name */}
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

      {/* Description */}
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

      {/* Price */}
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

      {/* Location */}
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

      {/* Submit */}
      <Pressable
        onPress={handleSubmit}
        disabled={submitting || isUploading}
        style={({ pressed }) => [
          styles.submitButton,
          (!isValid || submitting || isUploading) && styles.submitButtonDisabled,
          { opacity: pressed ? 0.9 : 1 },
        ]}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Ionicons
            name={isUploading ? "cloud-upload-outline" : "add-circle-outline"}
            size={20}
            color="#fff"
          />
        )}
        <Text style={styles.submitText}>
          {submitting
            ? "Saving..."
            : isUploading
            ? "Uploading photos..."
            : "List Item"}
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
  fieldError: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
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
