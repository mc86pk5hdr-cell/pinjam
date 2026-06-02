import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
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

import { ImagePickerGrid, type ImageItem } from "@/components/ImagePickerGrid";
import { CategoryPicker } from "@/components/CategoryPicker";
import Colors from "@/constants/colors";
import { getCategoryColor } from "@/constants/categories";
import {
  PRICING_TYPES,
  type RentalPricingType,
} from "@/constants/pricing";
import { useRentals } from "@/context/RentalsContext";
import { useAuth } from "@/context/AuthContext";
import { saveListingImages } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

const C = Colors.light;

export default function AddListingScreen() {
  const insets = useSafeAreaInsets();
  const { addListing } = useRentals();
  const { profile } = useAuth();

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  useEffect(() => {
    if (!isProfileComplete(profile)) {
      setMissingFields(missingProfileFields(profile));
      setShowProfileModal(true);
    }
  }, [profile]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [pricingType, setPricingType] = useState<RentalPricingType>("daily");
  const [rentalPrice, setRentalPrice] = useState("");
  const [location, setLocation] = useState("");
  const [images, setImages] = useState<ImageItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showImageError, setShowImageError] = useState(false);
  const [categoryError, setCategoryError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isUploading = images.some((img) => img.uploading);
  const hasUploadErrors = images.some((img) => img.error);
  const readyImages = images.filter((img) => img.objectPath && !img.error);

  const fieldsValid =
    title.trim().length > 0 &&
    description.trim().length > 0 &&
    rentalPrice.length > 0 &&
    parseFloat(rentalPrice) > 0 &&
    location.trim().length > 0;

  const isValid = fieldsValid && !!category && readyImages.length >= 1 && !isUploading;

  const handleImagesChange = (next: ImageItem[]) => {
    setImages(next);
    if (next.some((img) => img.objectPath)) setShowImageError(false);
  };

  const handleSubmit = async () => {
    setFormError(null);
    setCategoryError(false);

    if (!category) {
      setCategoryError(true);
      setFormError("Please select a category for your item.");
      return;
    }
    if (!fieldsValid) {
      setFormError("Please fill in all fields before listing your item.");
      return;
    }
    if (readyImages.length === 0) {
      setShowImageError(true);
      setFormError("At least one photo is required.");
      return;
    }
    if (isUploading) {
      setFormError("Photos are still uploading — please wait.");
      return;
    }
    if (hasUploadErrors) {
      setFormError("Some photos failed to upload. Remove them and try again.");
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

      const listingId = await addListing({
        title: title.trim(),
        description: description.trim(),
        category: category!,
        rentalPricingType: pricingType,
        rentalPrice: parseFloat(rentalPrice),
        location: location.trim(),
        imageColor: getCategoryColor(category!),
        images: listingImages,
        status: "available",
      });

      const { data: { session } } = await supabase.auth.getSession();
      await saveListingImages(listingId, listingImages, session?.access_token ?? null).catch(() => {});

      router.back();
    } catch (err: any) {
      if (Array.isArray(err?.missingFields) && err.missingFields.length > 0) {
        setMissingFields(err.missingFields);
        setShowProfileModal(true);
      } else {
        setFormError("Could not save your listing. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <CompleteProfileModal
        visible={showProfileModal}
        onClose={() => { setShowProfileModal(false); router.back(); }}
        missing={missingFields}
      />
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
          onChangeText={(v) => { setTitle(v); setFormError(null); }}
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
          onChangeText={(v) => { setDescription(v); setFormError(null); }}
          multiline
          numberOfLines={4}
          returnKeyType="next"
          textAlignVertical="top"
        />
      </View>

      {/* Category */}
      <View style={styles.section}>
        <Text style={styles.label}>
          Category <Text style={styles.required}>*</Text>
        </Text>
        <CategoryPicker
          value={category}
          onChange={(slug) => {
            setCategory(slug);
            setCategoryError(false);
            setFormError(null);
          }}
          error={categoryError}
        />
        {categoryError && (
          <Text style={styles.fieldError}>Category is required.</Text>
        )}
      </View>

      {/* Rental Duration Type */}
      <View style={styles.section}>
        <Text style={styles.label}>
          Rental Duration <Text style={styles.required}>*</Text>
        </Text>
        <View style={styles.radioGroup}>
          {PRICING_TYPES.map((pt) => {
            const selected = pricingType === pt.value;
            return (
              <Pressable
                key={pt.value}
                onPress={() => { setPricingType(pt.value); setFormError(null); }}
                style={({ pressed }) => [
                  styles.radioRow,
                  selected && styles.radioRowSelected,
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={[styles.radioCircle, selected && styles.radioCircleSelected]}>
                  {selected && <View style={styles.radioInner} />}
                </View>
                <Text style={[styles.radioLabel, selected && styles.radioLabelSelected]}>
                  {pt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Price */}
      <View style={styles.section}>
        <Text style={styles.label}>
          {PRICING_TYPES.find((p) => p.value === pricingType)?.label} Price ($)
        </Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={C.textTertiary}
          value={rentalPrice}
          onChangeText={(v) => { setRentalPrice(v); setFormError(null); }}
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
          onChangeText={(v) => { setLocation(v); setFormError(null); }}
          returnKeyType="done"
        />
      </View>

      {/* Inline form error */}
      {formError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={16} color={C.error} />
          <Text style={styles.errorBannerText}>{formError}</Text>
        </View>
      )}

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
    </>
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
  required: {
    color: C.error,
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
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.error + "12",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: C.error + "30",
  },
  errorBannerText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.error,
    flex: 1,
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
  radioGroup: {
    gap: 8,
  },
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
  },
  radioRowSelected: {
    borderColor: C.text,
    backgroundColor: C.background,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: C.textTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  radioCircleSelected: {
    borderColor: C.text,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.text,
  },
  radioLabel: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  radioLabelSelected: {
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
});
