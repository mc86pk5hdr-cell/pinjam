import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { supabase } from "@/lib/supabase";

const C = Colors.light;

type StrengthLevel = "none" | "weak" | "fair" | "strong";

function getPasswordStrength(pw: string): StrengthLevel {
  if (pw.length === 0) return "none";
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigit = /[0-9]/.test(pw);
  const hasSpecial = /[^a-zA-Z0-9]/.test(pw);
  const variety = [hasLower, hasUpper, hasDigit, hasSpecial].filter(Boolean).length;

  if (pw.length < 6 || variety < 2) return "weak";
  if (pw.length >= 8 && variety >= 3) return "strong";
  return "fair";
}

const STRENGTH_CONFIG: Record<
  Exclude<StrengthLevel, "none">,
  { label: string; color: string; bars: number }
> = {
  weak: { label: "Weak", color: C.error, bars: 1 },
  fair: { label: "Fair", color: C.warning, bars: 2 },
  strong: { label: "Strong", color: C.success, bars: 3 },
};

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const strength = getPasswordStrength(password);
  const isStrongEnough = strength === "fair" || strength === "strong";

  const handleReset = async () => {
    setError(null);
    if (!password || !confirmPassword) {
      setError("Please fill in both password fields.");
      return;
    }
    if (!isStrongEnough) {
      setError("Please choose a stronger password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoading(true);
    try {
      const { error: supaErr } = await supabase.auth.updateUser({ password });
      if (supaErr) throw supaErr;
      setSuccess(true);
    } catch (err: any) {
      setError(err.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isSubmitDisabled = loading || !isStrongEnough;

  if (success) {
    return (
      <View style={[styles.flex, styles.successContainer, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.iconWrap}>
          <Ionicons name="checkmark-circle" size={48} color={C.success} />
        </View>
        <Text style={styles.title}>Password updated!</Text>
        <Text style={styles.subtitle}>Your password has been changed. You are now signed in.</Text>
        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={styles.btn}
        >
          <Text style={styles.btnText}>Continue</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={[
          styles.container,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={styles.iconWrap}>
          <Ionicons name="key-outline" size={40} color={C.tint} />
        </View>

        <Text style={styles.title}>Set new password</Text>
        <Text style={styles.subtitle}>
          Choose a strong password for your account.
        </Text>

        <View style={styles.form}>
          {/* Inline error */}
          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={15} color={C.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>New Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color={C.textTertiary} />
              <TextInput
                style={[styles.input, styles.inputFlex]}
                placeholder="Min. 6 characters"
                placeholderTextColor={C.textTertiary}
                value={password}
                onChangeText={(v) => { setPassword(v); setError(null); }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="next"
              />
              <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={18}
                  color={C.textTertiary}
                />
              </Pressable>
            </View>

            {strength !== "none" && (
              <View style={styles.strengthContainer}>
                <View style={styles.barsRow}>
                  {[1, 2, 3].map((bar) => {
                    const config = STRENGTH_CONFIG[strength as Exclude<StrengthLevel, "none">];
                    const filled = bar <= config.bars;
                    return (
                      <View
                        key={bar}
                        style={[
                          styles.bar,
                          { backgroundColor: filled ? config.color : C.cardBorder },
                        ]}
                      />
                    );
                  })}
                </View>
                <Text
                  style={[
                    styles.strengthLabel,
                    { color: STRENGTH_CONFIG[strength as Exclude<StrengthLevel, "none">].color },
                  ]}
                >
                  {STRENGTH_CONFIG[strength as Exclude<StrengthLevel, "none">].label}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color={C.textTertiary} />
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={C.textTertiary}
                value={confirmPassword}
                onChangeText={(v) => { setConfirmPassword(v); setError(null); }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleReset}
              />
            </View>
          </View>

          <Pressable
            onPress={handleReset}
            disabled={isSubmitDisabled}
            style={({ pressed }) => [
              styles.btn,
              { opacity: pressed || isSubmitDisabled ? 0.5 : 1 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.btnText}>Update Password</Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: C.background },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    gap: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  successContainer: {
    flex: 1,
    paddingHorizontal: 24,
    gap: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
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
  form: { width: "100%", gap: 14, marginTop: 8 },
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
  fieldGroup: { gap: 6 },
  label: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: C.cardBorder,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  inputFlex: { flex: 1 },
  strengthContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  barsRow: {
    flex: 1,
    flexDirection: "row",
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    minWidth: 40,
    textAlign: "right",
  },
  btn: {
    backgroundColor: C.tint,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 4,
    width: "100%",
  },
  btnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
