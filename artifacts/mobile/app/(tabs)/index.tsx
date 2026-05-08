import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CategoryChip } from "@/components/CategoryChip";
import { ListingCard } from "@/components/ListingCard";
import Colors from "@/constants/colors";
import { Category, useRentals } from "@/context/RentalsContext";

const C = Colors.light;

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "electronics", label: "Electronics" },
  { key: "tools", label: "Tools" },
  { key: "outdoors", label: "Outdoors" },
  { key: "vehicles", label: "Vehicles" },
  { key: "sports", label: "Sports" },
  { key: "furniture", label: "Furniture" },
  { key: "clothing", label: "Clothing" },
  { key: "other", label: "Other" },
];

let savedExploreScrollOffset = 0;
let savedExploreSearch = "";
let savedExploreCategory: Category | null = null;

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { listings } = useRentals();
  const [search, setSearch] = useState(savedExploreSearch);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    savedExploreCategory
  );

  const handleSetSearch = useCallback((text: string) => {
    savedExploreSearch = text;
    setSearch(text);
  }, []);

  const handleSetCategory = useCallback((cat: Category | null) => {
    savedExploreCategory = cat;
    setSelectedCategory(cat);
  }, []);
  const listRef = useRef<FlatList>(null);
  const needsRestore = useRef(false);

  useFocusEffect(
    useCallback(() => {
      needsRestore.current = true;
    }, [])
  );

  const handleContentSizeChange = useCallback(() => {
    if (needsRestore.current && savedExploreScrollOffset > 0 && listRef.current) {
      listRef.current.scrollToOffset({
        offset: savedExploreScrollOffset,
        animated: false,
      });
      needsRestore.current = false;
    }
  }, []);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      savedExploreScrollOffset = e.nativeEvent.contentOffset.y;
    },
    []
  );

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      const matchSearch =
        !search ||
        l.title.toLowerCase().includes(search.toLowerCase()) ||
        l.location.toLowerCase().includes(search.toLowerCase());
      const matchCategory =
        !selectedCategory || l.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [listings, search, selectedCategory]);

  const topPad =
    Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Pinjam</Text>
          <Text style={styles.subtitle}>Find anything to rent nearby</Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/add-listing");
          }}
          style={({ pressed }) => [
            styles.addButton,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={C.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search items..."
          placeholderTextColor={C.textTertiary}
          value={search}
          onChangeText={handleSetSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable onPress={() => handleSetSearch("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={C.textTertiary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categories}
        style={styles.categoriesScroll}
      >
        {CATEGORIES.map((cat) => (
          <CategoryChip
            key={cat.key}
            category={cat.key}
            label={cat.label}
            selected={selectedCategory === cat.key}
            onPress={() =>
              handleSetCategory(
                selectedCategory === cat.key ? null : cat.key
              )
            }
          />
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="search-outline" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>No results found</Text>
          <Text style={styles.emptyText}>
            Try a different search or category
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onContentSizeChange={handleContentSizeChange}
          renderItem={({ item }) => (
            <View style={styles.cardWrapper}>
              <ListingCard listing={item} />
            </View>
          )}
        />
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  greeting: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 14,
    backgroundColor: C.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    padding: 0,
  },
  categoriesScroll: {
    flexGrow: 0,
    marginBottom: 16,
  },
  categories: {
    paddingHorizontal: 20,
    gap: 8,
    flexDirection: "row",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  row: {
    gap: 12,
    marginBottom: 12,
  },
  cardWrapper: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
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
  },
});
