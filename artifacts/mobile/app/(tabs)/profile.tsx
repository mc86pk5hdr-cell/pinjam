import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import COUNTRIES from "@/constants/countries";

import { ReviewsSection } from "@/components/ReviewsSection";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { useRentals } from "@/context/RentalsContext";
import { supabase } from "@/lib/supabase";

const C = Colors.light;

interface StatCardProps {
  label: string;
  value: string | number;
  icon: string;
  color: string;
}

function StatCard({ label, value, icon, color }: StatCardProps) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Ionicons name={icon as any} size={20} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, user, signOut, updateProfile } = useAuth();
  const { myListings, myRentals, deleteListing } = useRentals();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone_number ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [stateField, setStateField] = useState(profile?.state ?? "");
  const [postalCode, setPostalCode] = useState(profile?.postal_code ?? "");
  const [country, setCountry] = useState(profile?.country ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const initials = (profile?.full_name ?? user?.email ?? "?")
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const joinedDate = profile?.joined_date
    ? new Date(profile.joined_date).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "";

  const handleSave = async () => {
    setSaveError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaving(true);
    try {
      await updateProfile({
        full_name: name.trim(),
        phone_number: phone.trim(),
        bio: bio.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateField.trim(),
        postal_code: postalCode.trim(),
        country: country.trim(),
      });
      setEditing(false);
    } catch (err: any) {
      setSaveError(err.message ?? "Could not save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/auth/login");
    } finally {
      setSigningOut(false);
      setConfirmSignOut(false);
    }
  };

  const handlePickAvatar = async () => {
    setAvatarError(null);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setAvatarError("Photo library access is needed to change your photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || !user) return;

    setAvatarUploading(true);
    try {
      const asset = result.assets[0];
      const ext = asset.uri.split(".").pop() ?? "jpg";
      const path = `profile-photos/${user.id}.${ext}`;

      const fileRes = await fetch(asset.uri);
      const blob = await fileRes.blob();

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { upsert: true, contentType: `image/${ext}` });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      await updateProfile({ profile_photo: data.publicUrl });
    } catch (err: any) {
      setAvatarError(err.message ?? "Could not upload photo. Please try again.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [countrySearch]);

  return (
    <>
    <Modal
      visible={countryModalVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setCountryModalVisible(false)}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Select Country</Text>
          <Pressable
            onPress={() => setCountryModalVisible(false)}
            hitSlop={8}
            style={styles.modalCloseBtn}
          >
            <Ionicons name="close" size={22} color={C.text} />
          </Pressable>
        </View>
        <View style={styles.modalSearchWrap}>
          <Ionicons name="search-outline" size={16} color={C.textSecondary} />
          <TextInput
            style={styles.modalSearchInput}
            placeholder="Search countries…"
            placeholderTextColor={C.textTertiary}
            value={countrySearch}
            onChangeText={setCountrySearch}
            autoFocus
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
        <FlatList
          data={filteredCountries}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={styles.modalDivider} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setCountry(item);
                setCountryModalVisible(false);
              }}
              style={({ pressed }) => [
                styles.modalItem,
                pressed && styles.modalItemPressed,
                item === country && styles.modalItemSelected,
              ]}
            >
              <Text
                style={[
                  styles.modalItemText,
                  item === country && styles.modalItemTextSelected,
                ]}
              >
                {item}
              </Text>
              {item === country && (
                <Ionicons name="checkmark" size={18} color={C.tint} />
              )}
            </Pressable>
          )}
        />
      </View>
    </Modal>
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad, paddingBottom: bottomPad + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header row */}
      <View style={styles.headerRow}>
        <Text style={styles.screenTitle}>My Profile</Text>
        {!confirmSignOut ? (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setConfirmSignOut(true);
            }}
            style={styles.logoutBtn}
            hitSlop={8}
          >
            <Ionicons name="log-out-outline" size={20} color={C.error} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        ) : (
          <View style={styles.confirmRow}>
            <Text style={styles.confirmLabel}>Sign out?</Text>
            <Pressable
              onPress={() => setConfirmSignOut(false)}
              style={styles.confirmCancel}
            >
              <Text style={styles.confirmCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSignOut}
              disabled={signingOut}
              style={[styles.confirmAction, { opacity: signingOut ? 0.7 : 1 }]}
            >
              {signingOut ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.confirmActionText}>Yes</Text>
              )}
            </Pressable>
          </View>
        )}
      </View>

      {/* Avatar + info */}
      <View style={styles.profileHeader}>
        <Pressable onPress={handlePickAvatar} style={styles.avatarWrap}>
          {avatarUploading ? (
            <View style={styles.avatar}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : profile?.profile_photo ? (
            <Image source={{ uri: profile.profile_photo }} style={styles.avatar} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <View style={styles.cameraOverlay}>
            <Ionicons name="camera" size={13} color="#fff" />
          </View>
        </Pressable>

        {/* Avatar error */}
        {avatarError ? (
          <View style={styles.avatarErrorWrap}>
            <Text style={styles.avatarErrorText}>{avatarError}</Text>
          </View>
        ) : (
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profile?.full_name ?? user?.email ?? "User"}</Text>
            {joinedDate ? (
              <Text style={styles.profileJoined}>Member since {joinedDate}</Text>
            ) : null}
            {(profile?.average_rating ?? 0) > 0 && (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={styles.ratingText}>{profile!.average_rating.toFixed(1)} rating</Text>
              </View>
            )}
          </View>
        )}

        <Pressable
          onPress={() => {
            if (editing) {
              handleSave();
            } else {
              setSaveError(null);
              setName(profile?.full_name ?? "");
              setPhone(profile?.phone_number ?? "");
              setBio(profile?.bio ?? "");
              setAddress(profile?.address ?? "");
              setCity(profile?.city ?? "");
              setStateField(profile?.state ?? "");
              setPostalCode(profile?.postal_code ?? "");
              setCountry(profile?.country ?? "");
              setEditing(true);
            }
          }}
          disabled={saving}
          style={({ pressed }) => [
            styles.editButton,
            editing && styles.editButtonActive,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons
              name={editing ? "checkmark" : "pencil"}
              size={16}
              color={editing ? "#fff" : C.tint}
            />
          )}
        </Pressable>
      </View>

      {/* Save error */}
      {saveError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={15} color={C.error} />
          <Text style={styles.errorText}>{saveError}</Text>
        </View>
      ) : null}

      {/* Stats */}
      <View style={styles.stats}>
        <StatCard label="Listings" value={myListings.length} icon="grid-outline" color={C.tint} />
        <StatCard label="Rentals" value={myRentals.length} icon="bag-handle-outline" color={C.success} />
        <StatCard
          label="Rating"
          value={(profile?.average_rating ?? 0) > 0 ? profile!.average_rating.toFixed(1) : "—"}
          icon="star-outline"
          color="#F59E0B"
        />
      </View>

      {/* Personal info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Personal Info</Text>
        <View style={styles.infoCard}>
          <InfoRow
            icon="person-outline"
            label="Name"
            value={editing ? name : (profile?.full_name ?? "")}
            editing={editing}
            onChange={setName}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="mail-outline"
            label="Email"
            value={user?.email ?? ""}
            editing={false}
            onChange={() => {}}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="call-outline"
            label="Phone"
            value={editing ? phone : (profile?.phone_number ?? "—")}
            editing={editing}
            onChange={setPhone}
            keyboardType="phone-pad"
          />
          <View style={styles.divider} />
          <InfoRow
            icon="home-outline"
            label="Street Address"
            value={editing ? address : (profile?.address ?? "—")}
            editing={editing}
            onChange={setAddress}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="business-outline"
            label="City"
            value={editing ? city : (profile?.city ?? "—")}
            editing={editing}
            onChange={setCity}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="map-outline"
            label="State / Province"
            value={editing ? stateField : (profile?.state ?? "—")}
            editing={editing}
            onChange={setStateField}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="mail-unread-outline"
            label="Postal Code"
            value={editing ? postalCode : (profile?.postal_code ?? "—")}
            editing={editing}
            onChange={setPostalCode}
            keyboardType="default"
          />
          <View style={styles.divider} />
          <CountryPickerRow
            value={editing ? country : (profile?.country ?? "—")}
            editing={editing}
            onPress={() => {
              setCountrySearch("");
              setCountryModalVisible(true);
            }}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="text-outline"
            label="Bio"
            value={editing ? bio : (profile?.bio ?? "—")}
            editing={editing}
            onChange={setBio}
            multiline
          />
        </View>
      </View>

      {/* My Listings */}
      {myListings.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Listings</Text>
          <View style={styles.listingsCard}>
            {myListings.map((listing, index) => (
              <View key={listing.id}>
                {index > 0 && <View style={styles.divider} />}
                <View style={styles.listingRow}>
                  <View style={[styles.listingDot, { backgroundColor: listing.imageColor }]} />
                  <View style={styles.listingInfo}>
                    <Text style={styles.listingTitle} numberOfLines={1}>{listing.title}</Text>
                    <Text style={styles.listingPrice}>${listing.pricePerDay}/day</Text>
                  </View>

                  {confirmDeleteId === listing.id ? (
                    <View style={styles.deleteConfirmRow}>
                      <Text style={styles.deleteConfirmLabel}>Delete?</Text>
                      <Pressable
                        onPress={() => setConfirmDeleteId(null)}
                        style={styles.deleteCancelBtn}
                      >
                        <Text style={styles.deleteCancelText}>No</Text>
                      </Pressable>
                      <Pressable
                        onPress={async () => {
                          try {
                            await deleteListing(listing.id);
                          } catch {}
                          setConfirmDeleteId(null);
                        }}
                        style={styles.deleteConfirmBtn}
                      >
                        <Text style={styles.deleteConfirmText}>Yes</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setConfirmDeleteId(listing.id);
                      }}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={18} color={C.error} />
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Reviews */}
      <View style={styles.section}>
        <ReviewsSection userId={user?.id ?? ""} showDistribution={false} maxCards={3} />
      </View>

      {/* Sign out (bottom) */}
      {!confirmSignOut ? (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setConfirmSignOut(true);
          }}
          style={({ pressed }) => [styles.signOutCard, { opacity: pressed ? 0.8 : 1 }]}
        >
          <Ionicons name="log-out-outline" size={20} color={C.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      ) : (
        <View style={styles.signOutConfirmCard}>
          <Text style={styles.signOutConfirmTitle}>Sign out of Pinjam?</Text>
          <View style={styles.signOutConfirmActions}>
            <Pressable
              onPress={() => setConfirmSignOut(false)}
              style={styles.signOutCancelBtn}
            >
              <Text style={styles.signOutCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSignOut}
              disabled={signingOut}
              style={[styles.signOutConfirmBtn, { opacity: signingOut ? 0.7 : 1 }]}
            >
              {signingOut ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.signOutConfirmText}>Sign Out</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}
    </ScrollView>
    </>
  );
}

interface CountryPickerRowProps {
  value: string;
  editing: boolean;
  onPress: () => void;
}

function CountryPickerRow({ value, editing, onPress }: CountryPickerRowProps) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name="earth-outline" size={18} color={C.textSecondary} />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>Country</Text>
        {editing ? (
          <Pressable onPress={onPress} style={styles.countryPickerBtn}>
            <Text style={[styles.infoInput, !value && { color: C.textTertiary }]}>
              {value || "Select country…"}
            </Text>
            <Ionicons name="chevron-down" size={16} color={C.tint} />
          </Pressable>
        ) : (
          <Text style={styles.infoValue}>{value || "—"}</Text>
        )}
      </View>
    </View>
  );
}

interface InfoRowProps {
  icon: string;
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
  multiline?: boolean;
}

function InfoRow({ icon, label, value, editing, onChange, keyboardType = "default", multiline }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as any} size={18} color={C.textSecondary} />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        {editing ? (
          <TextInput
            style={[styles.infoInput, multiline && styles.infoInputMulti]}
            value={value}
            onChangeText={onChange}
            keyboardType={keyboardType}
            autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
            multiline={multiline}
            numberOfLines={multiline ? 3 : 1}
          />
        ) : (
          <Text style={styles.infoValue}>{value || "—"}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  content: { paddingHorizontal: 20, gap: 24 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  logoutText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.error,
  },
  confirmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  confirmLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  confirmCancel: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  confirmCancelText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  confirmAction: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: C.error,
    minWidth: 32,
    alignItems: "center",
  },
  confirmActionText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatarWrap: { position: "relative" },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarText: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  cameraOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: C.background,
  },
  avatarErrorWrap: {
    flex: 1,
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 10,
  },
  avatarErrorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
    lineHeight: 16,
  },
  profileInfo: { flex: 1, gap: 3 },
  profileName: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  profileJoined: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  editButtonActive: { backgroundColor: C.tint },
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
    marginTop: -8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.error,
    lineHeight: 18,
  },
  stats: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderLeftWidth: 3,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  section: { gap: 10 },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  infoCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
  },
  infoContent: { flex: 1, gap: 2 },
  infoLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: C.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  infoInput: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.tint,
    padding: 0,
    borderBottomWidth: 1,
    borderBottomColor: C.tint,
  },
  infoInputMulti: { minHeight: 48 },
  divider: {
    height: 1,
    backgroundColor: C.separator,
    marginLeft: 44,
  },
  listingsCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  listingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  listingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  listingInfo: { flex: 1, gap: 2 },
  listingTitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  listingPrice: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  deleteConfirmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deleteConfirmLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  deleteCancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  deleteCancelText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  deleteConfirmBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: C.error,
  },
  deleteConfirmText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  signOutCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 14,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  signOutText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.error,
  },
  signOutConfirmCard: {
    backgroundColor: "#FEF2F2",
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "#FECACA",
    gap: 16,
    alignItems: "center",
  },
  signOutConfirmTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  signOutConfirmActions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  signOutCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
    alignItems: "center",
  },
  signOutCancelText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
  },
  signOutConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: C.error,
    alignItems: "center",
  },
  signOutConfirmText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  countryPickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: C.tint,
    paddingBottom: 1,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: C.background,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.separator,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: C.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    padding: 0,
  },
  modalDivider: {
    height: 1,
    backgroundColor: C.separator,
    marginLeft: 16,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  modalItemPressed: {
    backgroundColor: C.tintLight,
  },
  modalItemSelected: {
    backgroundColor: C.tintLight,
  },
  modalItemText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  modalItemTextSelected: {
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
});
