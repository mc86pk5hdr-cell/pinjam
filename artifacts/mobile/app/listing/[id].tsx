import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Dimensions,
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ReviewsSection } from "@/components/ReviewsSection";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";
import Colors from "@/constants/colors";
import { getCategoryIcon, getCategoryLabel } from "@/constants/categories";
import {
  DURATION_OPTIONS,
  computeEquivalentDays,
  formatTotalLabel,
  formatListingPrice,
  getPricingUnitShort,
} from "@/constants/pricing";
import { useRentals } from "@/context/RentalsContext";
import { useAuth } from "@/context/AuthContext";
import { getImageUrl } from "@/lib/storage";
import { createBooking, initiatePayment } from "@workspace/api-client-react";
import { getOrCreateConversation } from "@/lib/messaging";

const C = Colors.light;

const ADMIN_EMAIL = "hambaallah@me.com";

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { getListingById, isSaved, toggleSaved, addRental, currentUser, deleteListing } =
    useRentals();
  const { user, profile } = useAuth();
  const listing = getListingById(id);
  const pricingType = listing?.rentalPricingType ?? "daily";
  const durationOptions = DURATION_OPTIONS[pricingType];
  const defaultQty = durationOptions[Math.floor(durationOptions.length / 2)] ?? durationOptions[0];
  const [selectedQuantity, setSelectedQuantity] = useState(defaultQty);
  const [renting, setRenting] = useState(false);
  const [rentingStep, setRentingStep] = useState("");
  const [messaging, setMessaging] = useState(false);
  const [rentError, setRentError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const screenWidth = Dimensions.get("window").width;

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  if (!listing) {
    return (
      <View style={styles.notFound}>
        <Ionicons name="search-outline" size={48} color={C.textTertiary} />
        <Text style={styles.notFoundText}>Listing not found</Text>
      </View>
    );
  }

  const saved = isSaved(listing.id);
  const isOwner = listing.ownerId === (user?.id ?? "");
  const isAdmin = profile?.is_admin === true || user?.email === ADMIN_EMAIL;
  const canEdit = isOwner || isAdmin;
  const iconName = getCategoryIcon(listing.category);
  const categoryColor = listing.imageColor;
  const rentalPrice = listing.rentalPrice ?? listing.pricePerDay ?? 0;
  const total = rentalPrice * selectedQuantity;
  const unitShort = getPricingUnitShort(pricingType);
  const sortedImages = [...(listing.images ?? [])].sort((a, b) =>
    a.isCover === b.isCover ? a.sortOrder - b.sortOrder : a.isCover ? -1 : 1
  );

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteListing(listing.id);
      router.back();
    } catch {
      setDeleteError("Could not delete. Please try again.");
      setDeleting(false);
      setDeleteConfirm(false);
    }
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleSaved(listing.id);
  };

  const handleMessage = async () => {
    if (isOwner) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMessageError(null);
    setMessaging(true);
    try {
      const conv = await getOrCreateConversation({
        initiatorId: user?.id ?? currentUser?.id,
        initiatorName: currentUser?.name ?? "Guest",
        recipientId: listing.ownerId,
        recipientName: listing.ownerName,
        relatedListingId: listing.id,
        relatedListingTitle: listing.title,
      });
      router.push(
        `/chat/${conv.id}?recipientName=${encodeURIComponent(listing.ownerName)}&listingTitle=${encodeURIComponent(listing.title)}`
      );
    } catch {
      setMessageError("Could not start a conversation. Please try again.");
    } finally {
      setMessaging(false);
    }
  };

  const handleRent = async () => {
    if (!isProfileComplete(profile)) {
      setMissingFields(missingProfileFields(profile));
      setShowProfileModal(true);
      return;
    }
    setRentError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setRenting(true);

    try {
      // Step 1: Create a pending booking
      setRentingStep("Creating booking...");
      const now = Date.now();
      const equivalentDays = computeEquivalentDays(selectedQuantity, pricingType);
      const startDate = new Date(now + 86400000); // tomorrow
      const endDate = new Date(now + 86400000 * (equivalentDays + 1));
      const booking = await createBooking({
        listingId: listing.id,
        listingTitle: listing.title,
        renterId: user?.id ?? currentUser?.id ?? "",
        ownerId: listing.ownerId,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        days: equivalentDays,
        pricePerDay: total / equivalentDays,
        totalAmount: total,
        currency: "USD",
      });

      // Step 2: Create a Cybersource payment session
      setRentingStep("Preparing payment...");
      const session = await initiatePayment({
        bookingId: booking.id,
        customerEmail: currentUser?.email ?? "guest@pinjam.app",
        customerFirstName: currentUser?.name?.split(" ")[0] ?? "Guest",
        customerLastName: currentUser?.name?.split(" ").slice(1).join(" ") || "User",
      });

      // Step 3: Navigate to the embedded in-app checkout WebView
      setRenting(false);
      setRentingStep("");
      router.push(
        `/payment/checkout?redirectUrl=${encodeURIComponent(session.redirectUrl)}&bookingId=${encodeURIComponent(booking.id)}`
      );
      return;
    } catch (err: any) {
      const missingFromApi: string[] | undefined =
        err?.data?.missingFields ?? err?.missingFields;
      if (Array.isArray(missingFromApi) && missingFromApi.length > 0) {
        setMissingFields(missingFromApi);
        setShowProfileModal(true);
      } else {
        const msg =
          err?.data?.error ?? err?.message ?? "Something went wrong. Please try again.";
        setRentError(msg);
      }
    } finally {
      setRenting(false);
      setRentingStep("");
    }
  };

  return (
    <View style={styles.container}>
      <CompleteProfileModal
        visible={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        missing={missingFields}
      />
      {/* Hero — real images or category icon fallback */}
      {sortedImages.length > 0 ? (
        <View style={styles.hero}>
          <FlatList
            data={sortedImages}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item, i) => item.objectPath + i}
            renderItem={({ item }) => (
              <Image
                source={{ uri: getImageUrl(item.objectPath) }}
                style={[styles.heroImage, { width: screenWidth }]}
                resizeMode="cover"
              />
            )}
          />
          {sortedImages.length > 1 && (
            <View style={styles.imageDotRow}>
              {sortedImages.map((_, i) => (
                <View key={i} style={[styles.imageDot, i === 0 && styles.imageDotActive]} />
              ))}
            </View>
          )}
          <Pressable onPress={handleSave} style={styles.saveButton}>
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={22}
              color={saved ? "#EF4444" : "#fff"}
            />
          </Pressable>
        </View>
      ) : (
        <View
          style={[styles.hero, { backgroundColor: categoryColor + "15" }]}
        >
          <View style={[styles.heroIconBadge, { backgroundColor: categoryColor }]}>
            <Ionicons name={iconName as any} size={48} color="#fff" />
          </View>
          <Pressable onPress={handleSave} style={styles.saveButton}>
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={22}
              color={saved ? "#EF4444" : C.text}
            />
          </Pressable>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomPad + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topInfo}>
          <View
            style={[styles.categoryBadge, { backgroundColor: categoryColor + "18" }]}
          >
            <Text style={[styles.categoryText, { color: categoryColor }]}>
              {getCategoryLabel(listing.category)}
            </Text>
          </View>
          {listing.status === "rented" && (
            <View style={styles.rentedBadge}>
              <Text style={styles.rentedText}>Currently Rented</Text>
            </View>
          )}
        </View>

        <Text style={styles.title}>{listing.title}</Text>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={C.textSecondary} />
            <Text style={styles.metaText}>{listing.location}</Text>
          </View>
          {listing.reviewCount > 0 && (
            <View style={styles.metaItem}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.metaText}>
                {listing.rating.toFixed(1)} ({listing.reviewCount} reviews)
              </Text>
            </View>
          )}
        </View>

        <View style={styles.ownerCard}>
          <View style={styles.ownerAvatar}>
            <Text style={styles.ownerAvatarText}>
              {listing.ownerName.charAt(0)}
            </Text>
          </View>
          <View>
            <Text style={styles.ownerLabel}>Listed by</Text>
            <Text style={styles.ownerName}>{listing.ownerName}</Text>
          </View>
          {isOwner && (
            <View style={styles.youBadge}>
              <Text style={styles.youBadgeText}>You</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About this item</Text>
          <Text style={styles.description}>{listing.description}</Text>
        </View>

        <View style={styles.section}>
          <ReviewsSection listingId={listing.id} />
        </View>

        {!isOwner && listing.status === "available" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select duration</Text>
            <View style={styles.daysRow}>
              {durationOptions.map((qty) => (
                <Pressable
                  key={qty}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelectedQuantity(qty);
                  }}
                  style={[
                    styles.dayChip,
                    selectedQuantity === qty && styles.dayChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayChipText,
                      selectedQuantity === qty && styles.dayChipTextSelected,
                    ]}
                  >
                    {qty}{unitShort}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.paymentBadgeRow}>
              <Ionicons name="lock-closed" size={13} color={C.textTertiary} />
              <Text style={styles.paymentBadgeText}>
                Secure payment via Visa / Mastercard
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {!isOwner && listing.status === "available" && (
        <View>
          {(rentError || messageError) && (
            <View style={styles.footerError}>
              <Ionicons name="alert-circle-outline" size={14} color={C.error} />
              <Text style={styles.footerErrorText} numberOfLines={2}>
                {rentError ?? messageError}
              </Text>
            </View>
          )}
          <View
            style={[
              styles.footer,
              { paddingBottom: bottomPad + 16 },
            ]}
          >
            <View>
              <Text style={styles.footerLabel}>
                {formatTotalLabel(selectedQuantity, pricingType)}
              </Text>
              <Text style={styles.footerPrice}>${total}</Text>
            </View>
            <View style={styles.footerActions}>
              <Pressable
                onPress={handleMessage}
                disabled={messaging}
                style={({ pressed }) => [
                  styles.msgButton,
                  { opacity: pressed || messaging ? 0.7 : 1 },
                ]}
              >
                <Ionicons name={messaging ? "hourglass-outline" : "chatbubble-ellipses-outline"} size={20} color={C.tint} />
              </Pressable>
              <Pressable
                onPress={handleRent}
                disabled={renting}
                style={({ pressed }) => [
                  styles.rentButton,
                  { opacity: pressed || renting ? 0.75 : 1 },
                ]}
              >
                <Text style={styles.rentButtonText}>
                  {renting ? (rentingStep || "Processing...") : "Rent Now"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {canEdit && (
        <View>
          {deleteError && (
            <View style={styles.footerError}>
              <Ionicons name="alert-circle-outline" size={15} color={C.error} />
              <Text style={styles.footerErrorText}>{deleteError}</Text>
            </View>
          )}
          <View style={[styles.footer, { paddingBottom: bottomPad + 16 }]}>
            <View>
              {isAdmin && !isOwner ? (
                <View style={styles.adminTagRow}>
                  <Ionicons name="shield-checkmark" size={13} color={C.tint} />
                  <Text style={styles.adminTagText}>Admin editing</Text>
                </View>
              ) : (
                <Text style={styles.ownerFooterText}>This is your listing</Text>
              )}
              <View style={styles.priceDisplay}>
                <Text style={styles.footerPrice}>
                  {formatListingPrice(rentalPrice, pricingType)}
                </Text>
              </View>
            </View>
            <View style={styles.footerActions}>
              {deleteConfirm ? (
                <View style={styles.deleteConfirmRow}>
                  <Text style={styles.deleteConfirmLabel}>Delete?</Text>
                  <Pressable
                    onPress={() => setDeleteConfirm(false)}
                    style={styles.deleteCancelBtn}
                    disabled={deleting}
                  >
                    <Text style={styles.deleteCancelText}>No</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleDelete}
                    style={[styles.deleteYesBtn, { opacity: deleting ? 0.6 : 1 }]}
                    disabled={deleting}
                  >
                    <Text style={styles.deleteYesText}>
                      {deleting ? "Deleting…" : "Yes"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setDeleteConfirm(true);
                    }}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      { opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={18} color={C.error} />
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push(`/edit-listing/${listing.id}`)}
                    style={({ pressed }) => [
                      styles.editButton,
                      { opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Ionicons name="create-outline" size={18} color="#fff" />
                    <Text style={styles.editButtonText}>Edit</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  hero: {
    height: 260,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  heroImage: {
    height: 260,
  },
  imageDotRow: {
    position: "absolute",
    bottom: 12,
    flexDirection: "row",
    gap: 5,
    alignSelf: "center",
  },
  imageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  imageDotActive: {
    backgroundColor: "#fff",
    width: 18,
  },
  heroIconBadge: {
    width: 100,
    height: 100,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButton: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 3,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  topInfo: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  rentedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#FEF3C7",
  },
  rentedText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#D97706",
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.text,
    letterSpacing: -0.3,
    lineHeight: 30,
  },
  metaRow: {
    flexDirection: "row",
    gap: 16,
    flexWrap: "wrap",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  ownerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  ownerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
  },
  ownerAvatarText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  ownerLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  ownerName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  youBadge: {
    marginLeft: "auto" as any,
    backgroundColor: C.tintLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  youBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  description: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 23,
  },
  daysRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  dayChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 100,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
  },
  dayChipSelected: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  dayChipText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
  },
  dayChipTextSelected: {
    color: "#fff",
  },
  paymentBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  paymentBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.separator,
  },
  footerLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  footerPrice: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.text,
    letterSpacing: -0.5,
  },
  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  msgButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: C.tint + "40",
  },
  rentButton: {
    backgroundColor: C.tint,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    minWidth: 130,
    alignItems: "center",
  },
  rentButtonText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: C.background,
  },
  notFoundText: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  ownerFooterText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  priceDisplay: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  adminTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  adminTagText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.tint,
  },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.tint,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  editButtonText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.error + "15",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.error + "40",
  },
  deleteButtonText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.error,
  },
  deleteConfirmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deleteConfirmLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginRight: 4,
  },
  deleteCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: C.inputBackground,
    borderWidth: 1,
    borderColor: C.separator,
  },
  deleteCancelText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
  },
  deleteYesBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: C.error,
  },
  deleteYesText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  footerError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.error + "12",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: C.error + "25",
  },
  footerErrorText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.error,
    flex: 1,
  },
});
