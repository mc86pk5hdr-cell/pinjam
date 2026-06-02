import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

const C = Colors.light;
const DISMISSED_KEY_PREFIX = "profile_completion_banner_dismissed_";

export function ProfileCompletionBanner() {
  const { user, profile } = useAuth();
  const dismissedKey = user ? `${DISMISSED_KEY_PREFIX}${user.id}` : null;

  const [dismissed, setDismissed] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!dismissedKey) {
      setDismissed(false);
      setLoaded(true);
      return;
    }
    setLoaded(false);
    AsyncStorage.getItem(dismissedKey).then((val) => {
      setDismissed(val === "true");
      setLoaded(true);
    });
  }, [dismissedKey]);

  if (!loaded || !user || dismissed) return null;
  if (isProfileComplete(profile)) return null;

  const missing = missingProfileFields(profile);
  if (missing.length === 0) return null;

  async function handleDismiss() {
    if (!dismissedKey) return;
    await AsyncStorage.setItem(dismissedKey, "true");
    setDismissed(true);
  }

  return (
    <View style={styles.banner}>
      <Ionicons
        name="alert-circle"
        size={20}
        color="#b45309"
        style={styles.icon}
      />
      <View style={styles.body}>
        <Text style={styles.title}>Complete your profile</Text>
        <Text style={styles.subtitle}>Missing: {missing.join(", ")}</Text>
        <Pressable onPress={() => router.push("/(tabs)/profile")}>
          <Text style={styles.link}>Go to profile →</Text>
        </Pressable>
      </View>
      <Pressable onPress={handleDismiss} hitSlop={8} style={styles.close}>
        <Ionicons name="close" size={18} color="#92400e" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    gap: 10,
  },
  icon: {
    marginTop: 1,
    flexShrink: 0,
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#78350f",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#92400e",
    marginTop: 2,
  },
  link: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#92400e",
    textDecorationLine: "underline",
    marginTop: 6,
  },
  close: {
    flexShrink: 0,
  },
});
