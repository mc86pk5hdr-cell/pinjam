import React from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import Colors from "@/constants/colors";

const C = Colors.light;

interface CompleteProfileModalProps {
  visible: boolean;
  onClose: () => void;
  missing: string[];
}

export function CompleteProfileModal({ visible, onClose, missing }: CompleteProfileModalProps) {
  const handleGoToProfile = () => {
    onClose();
    router.push("/(tabs)/profile");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconWrap}>
            <Text style={styles.icon}>👤</Text>
          </View>

          <Text style={styles.title}>Complete your profile first</Text>
          <Text style={styles.subtitle}>
            Before you can continue, please fill in the following details on your profile:
          </Text>

          <View style={styles.fieldList}>
            {missing.map((field) => (
              <View key={field} style={styles.fieldRow}>
                <View style={styles.dot} />
                <Text style={styles.fieldText}>{field}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleGoToProfile}
              style={({ pressed }) => [styles.primaryBtn, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.primaryBtnText}>Complete Profile</Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.secondaryBtn, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={styles.secondaryBtnText}>Not now</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  icon: {
    fontSize: 26,
  },
  title: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  fieldList: {
    width: "100%",
    gap: 6,
    marginVertical: 4,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#F59E0B",
  },
  fieldText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  actions: {
    width: "100%",
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  secondaryBtn: {
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
});
