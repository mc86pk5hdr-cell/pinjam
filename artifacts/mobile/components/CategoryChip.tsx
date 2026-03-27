import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { Category, CATEGORY_COLORS } from "@/context/RentalsContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface CategoryChipProps {
  category: Category;
  label: string;
  selected: boolean;
  onPress: () => void;
}

const CATEGORY_ICONS: Record<Category, string> = {
  electronics: "camera",
  tools: "hammer",
  outdoors: "leaf",
  vehicles: "car",
  clothing: "shirt",
  furniture: "bed",
  sports: "bicycle",
  other: "cube",
};

export function CategoryChip({
  category,
  label,
  selected,
  onPress,
}: CategoryChipProps) {
  const color = CATEGORY_COLORS[category];
  const iconName = CATEGORY_ICONS[category];

  const handlePress = () => {
    Haptics.selectionAsync();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: color, borderColor: color },
        { opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Ionicons
        name={iconName as any}
        size={15}
        color={selected ? "#fff" : color}
      />
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  labelSelected: {
    color: "#fff",
  },
});
