import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ALL_CATEGORIES, CategoryDef, getCategoryDef } from "@/constants/categories";
import Colors from "@/constants/colors";

const C = Colors.light;

interface CategoryPickerProps {
  value: string | null;
  onChange: (slug: string) => void;
  error?: boolean;
  placeholder?: string;
}

export function CategoryPicker({
  value,
  onChange,
  error = false,
  placeholder = "Select a category...",
}: CategoryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const insets = useSafeAreaInsets();

  const selected = value ? getCategoryDef(value) : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_CATEGORIES;
    return ALL_CATEGORIES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.slug.includes(q)
    );
  }, [query]);

  const handleOpen = () => {
    Haptics.selectionAsync();
    setQuery("");
    setOpen(true);
  };

  const handleSelect = (cat: CategoryDef) => {
    Haptics.selectionAsync();
    onChange(cat.slug);
    setOpen(false);
  };

  const handleClose = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <Pressable
        onPress={handleOpen}
        style={({ pressed }) => [
          styles.trigger,
          error && styles.triggerError,
          { opacity: pressed ? 0.85 : 1 },
        ]}
      >
        {selected ? (
          <View style={styles.triggerSelected}>
            <Ionicons
              name={selected.icon as any}
              size={18}
              color={C.text}
            />
            <Text style={styles.triggerSelectedText}>{selected.label}</Text>
          </View>
        ) : (
          <Text style={styles.triggerPlaceholder}>{placeholder}</Text>
        )}
        <Ionicons name="chevron-down" size={16} color={C.textTertiary} />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleClose}
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Select Category</Text>
            <Pressable onPress={handleClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={20} color={C.text} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={C.textTertiary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search categories..."
              placeholderTextColor={C.textTertiary}
              value={query}
              onChangeText={setQuery}
              autoFocus={Platform.OS !== "web"}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={C.textTertiary} />
              </Pressable>
            )}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.slug}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => {
              const isSelected = value === item.slug;
              return (
                <Pressable
                  onPress={() => handleSelect(item)}
                  style={({ pressed }) => [
                    styles.row,
                    isSelected && styles.rowSelected,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: item.color + "18" }]}>
                    <Ionicons
                      name={item.icon as any}
                      size={18}
                      color={isSelected ? item.color : C.textSecondary}
                    />
                  </View>
                  <View style={styles.rowContent}>
                    <Text style={[styles.rowLabel, isSelected && styles.rowLabelSelected]}>
                      {item.label}
                    </Text>
                    {item.parent && (
                      <Text style={styles.rowParent}>
                        under{" "}
                        {ALL_CATEGORIES.find((c) => c.slug === item.parent)?.label}
                      </Text>
                    )}
                  </View>
                  {isSelected && (
                    <Ionicons name="checkmark" size={18} color={C.text} />
                  )}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyText}>No categories match "{query}"</Text>
              </View>
            }
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  triggerError: {
    borderColor: C.error,
  },
  triggerSelected: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  triggerSelectedText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  triggerPlaceholder: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  sheet: {
    flex: 1,
    backgroundColor: "#fff",
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: "#111",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    margin: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#111",
    padding: 0,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  separator: {
    height: 1,
    backgroundColor: "#F3F4F6",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  rowSelected: {
    backgroundColor: "#F9FAFB",
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: {
    flex: 1,
    gap: 1,
  },
  rowLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#111",
  },
  rowLabelSelected: {
    fontFamily: "Inter_600SemiBold",
  },
  rowParent: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
  },
  empty: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
  },
});
