import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import Colors from "@/constants/colors";
import {
  compressImage,
  getImageUrl,
  uploadImageToStorage,
  validateImageFile,
} from "@/lib/storage";

const C = Colors.light;

const MAX_IMAGES = 10;
const MAX_BYTES = 10 * 1024 * 1024;

export interface ImageItem {
  localUri: string;
  objectPath: string | null;
  isCover: boolean;
  sortOrder: number;
  uploading: boolean;
  uploadProgress: number;
  error: string | null;
}

interface ImagePickerGridProps {
  onChange: (images: ImageItem[]) => void;
}

export function ImagePickerGrid({ onChange }: ImagePickerGridProps) {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    onChangeRef.current(items);
  }, [items]);

  const isUploading = items.some((img) => img.uploading);

  async function pickImages(source: "camera" | "gallery") {
    setGlobalError(null);

    if (items.length >= MAX_IMAGES) {
      setGlobalError("Maximum 10 images allowed.");
      return;
    }

    const remaining = MAX_IMAGES - items.length;

    let result: ImagePicker.ImagePickerResult;

    if (source === "camera") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Camera access is needed to take photos."
        );
        return;
      }
      result = await ImagePicker.launchCameraAsync({
        mediaTypes: "images",
        quality: 1,
        allowsEditing: false,
      });
    } else {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Photo library access is needed to select images."
        );
        return;
      }
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        quality: 1,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
    }

    if (result.canceled) return;

    const assets = result.assets.slice(0, remaining);

    setItems((prev) => {
      const needCover = prev.length === 0;
      const newItems: ImageItem[] = assets.map((asset, idx) => {
        const sizeOk = !asset.fileSize || asset.fileSize <= MAX_BYTES;
        const validation = sizeOk
          ? validateImageFile(asset.uri, asset.fileSize ?? undefined)
          : { valid: false, error: "Image size cannot exceed 10MB." };

        return {
          localUri: asset.uri,
          objectPath: null,
          isCover: needCover && idx === 0,
          sortOrder: prev.length + idx,
          uploading: validation.valid,
          uploadProgress: 0,
          error: validation.valid ? null : (validation.error ?? null),
        };
      });
      return [...prev, ...newItems];
    });

    // Upload valid images (we need to capture the insertion indices)
    const insertionBase = items.length;
    assets.forEach((asset, relIdx) => {
      const sizeOk = !asset.fileSize || asset.fileSize <= MAX_BYTES;
      const validation = sizeOk
        ? validateImageFile(asset.uri, asset.fileSize ?? undefined)
        : { valid: false, error: "Image size cannot exceed 10MB." };
      if (!validation.valid) return;

      const globalIdx = insertionBase + relIdx;
      uploadOne(asset.uri, globalIdx);
    });
  }

  async function uploadOne(localUri: string, idx: number) {
    try {
      const compressed = await compressImage(localUri);

      setItems((prev) => {
        const next = [...prev];
        if (next[idx]) next[idx] = { ...next[idx], uploadProgress: 10 };
        return next;
      });

      const objectPath = await uploadImageToStorage(compressed, (pct) => {
        setItems((prev) => {
          const next = [...prev];
          if (next[idx]) next[idx] = { ...next[idx], uploadProgress: pct };
          return next;
        });
      });

      setItems((prev) => {
        const next = [...prev];
        if (next[idx]) {
          next[idx] = {
            ...next[idx],
            objectPath,
            uploading: false,
            uploadProgress: 100,
            error: null,
          };
        }
        return next;
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Upload failed. Try again.";
      setItems((prev) => {
        const next = [...prev];
        if (next[idx]) {
          next[idx] = {
            ...next[idx],
            uploading: false,
            uploadProgress: 0,
            error: msg,
          };
        }
        return next;
      });
    }
  }

  function removeImage(idx: number) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== idx).map((img, i) => ({
        ...img,
        sortOrder: i,
      }));
      if (next.length > 0 && !next.some((img) => img.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
  }

  function setCover(idx: number) {
    Haptics.selectionAsync();
    setItems((prev) => prev.map((img, i) => ({ ...img, isCover: i === idx })));
  }

  function moveImage(idx: number, direction: "left" | "right") {
    Haptics.selectionAsync();
    setItems((prev) => {
      const next = [...prev];
      const swapIdx = direction === "left" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= next.length) return prev;
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return next.map((img, i) => ({ ...img, sortOrder: i }));
    });
  }

  function showAddOptions() {
    // On web the file-picker must be triggered directly from the user gesture.
    // Alert callbacks break the gesture chain, causing the browser to block the
    // file input. Skip the sheet on web and open the gallery straight away.
    if (Platform.OS === "web") {
      pickImages("gallery");
      return;
    }
    Alert.alert("Add Photo", "Choose a source", [
      { text: "Camera", onPress: () => pickImages("camera") },
      { text: "Photo Library", onPress: () => pickImages("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Photos</Text>
        <Text style={styles.labelSub}>
          {items.length}/{MAX_IMAGES}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Add button */}
        {items.length < MAX_IMAGES && (
          <Pressable
            onPress={showAddOptions}
            style={({ pressed }) => [
              styles.addSlot,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="add-circle-outline" size={28} color={C.tint} />
            <Text style={styles.addSlotText}>Add Photo</Text>
          </Pressable>
        )}

        {/* Image thumbnails */}
        {items.map((img, idx) => (
          <View key={img.localUri + idx} style={styles.thumbWrapper}>
            <Image
              source={{
                uri: img.objectPath
                  ? getImageUrl(img.objectPath)
                  : img.localUri,
              }}
              style={styles.thumb}
              resizeMode="cover"
            />

            {/* Uploading overlay */}
            {img.uploading && (
              <View style={styles.uploadOverlay}>
                <ActivityIndicator size="small" color="#fff" />
                {img.uploadProgress > 0 && img.uploadProgress < 100 && (
                  <Text style={styles.uploadPct}>
                    {Math.round(img.uploadProgress)}%
                  </Text>
                )}
              </View>
            )}

            {/* Error overlay */}
            {img.error && !img.uploading && (
              <View style={styles.errorOverlay}>
                <Ionicons name="alert-circle" size={18} color="#fff" />
              </View>
            )}

            {/* Cover badge */}
            {img.isCover && (
              <View style={styles.coverBadge}>
                <Ionicons name="star" size={10} color="#fff" />
                <Text style={styles.coverText}>Cover</Text>
              </View>
            )}

            {/* Remove button */}
            <Pressable
              onPress={() => removeImage(idx)}
              style={styles.removeBtn}
              hitSlop={4}
            >
              <Ionicons name="close-circle" size={20} color="#fff" />
            </Pressable>

            {/* Controls row */}
            <View style={styles.controls}>
              {idx > 0 && (
                <Pressable
                  onPress={() => moveImage(idx, "left")}
                  style={styles.controlBtn}
                  hitSlop={4}
                >
                  <Ionicons name="chevron-back" size={12} color="#fff" />
                </Pressable>
              )}

              {!img.isCover && !img.uploading && img.objectPath && (
                <Pressable
                  onPress={() => setCover(idx)}
                  style={[styles.controlBtn, styles.controlBtnCenter]}
                  hitSlop={4}
                >
                  <Ionicons name="star-outline" size={12} color="#fff" />
                </Pressable>
              )}

              {idx < items.length - 1 && (
                <Pressable
                  onPress={() => moveImage(idx, "right")}
                  style={[styles.controlBtn, styles.controlBtnRight]}
                  hitSlop={4}
                >
                  <Ionicons name="chevron-forward" size={12} color="#fff" />
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Validation & status messages */}
      {items.length === 0 && (
        <Text style={styles.hint}>At least 1 photo is required.</Text>
      )}
      {globalError && <Text style={styles.errorText}>{globalError}</Text>}
      {items.some((img) => img.error) && (
        <Text style={styles.errorText}>
          Some images failed to upload. Remove them and try again.
        </Text>
      )}
      {isUploading && (
        <Text style={styles.hintUploading}>Uploading photos…</Text>
      )}
    </View>
  );
}

const THUMB_SIZE = 110;

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  labelSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  scrollContent: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 4,
  },
  addSlot: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.tint,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: C.tintLight,
  },
  addSlotText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: C.tint,
    textAlign: "center",
  },
  thumbWrapper: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 12,
  },
  uploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  uploadPct: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(239,68,68,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  coverBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.tint,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  coverText: {
    color: "#fff",
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.3,
  },
  removeBtn: {
    position: "absolute",
    top: 5,
    right: 5,
  },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    padding: 5,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  controlBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  controlBtnCenter: {
    marginLeft: "auto" as any,
    marginRight: "auto" as any,
  },
  controlBtnRight: {
    marginLeft: "auto" as any,
  },
  hint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
  },
  hintUploading: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  errorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
  },
});
