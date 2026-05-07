import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";

import Colors from "@/constants/colors";
import {
  type Review,
  type ReviewSummary,
  formatReviewDate,
  getListingReviews,
  getUserReviews,
} from "@/lib/reviews";

const C = Colors.light;

function StarRow({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={n <= Math.round(rating) ? "star" : "star-outline"}
          size={size}
          color={n <= Math.round(rating) ? "#F59E0B" : C.cardBorder}
        />
      ))}
    </View>
  );
}

function DistributionBar({
  star,
  count,
  total,
}: {
  star: number;
  count: number;
  total: number;
}) {
  const pct = total > 0 ? count / total : 0;
  return (
    <View style={distStyles.row}>
      <Text style={distStyles.label}>{star}★</Text>
      <View style={distStyles.track}>
        <View style={[distStyles.fill, { width: `${pct * 100}%` }]} />
      </View>
      <Text style={distStyles.pct}>{Math.round(pct * 100)}%</Text>
    </View>
  );
}

const distStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  label: {
    width: 22,
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    textAlign: "right",
  },
  track: {
    flex: 1,
    height: 6,
    backgroundColor: C.cardBorder,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: 6,
    backgroundColor: "#F59E0B",
    borderRadius: 3,
  },
  pct: {
    width: 32,
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    textAlign: "right",
  },
});

function ReviewCard({ review }: { review: Review }) {
  const initials = review.reviewerName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.header}>
        <View style={cardStyles.avatar}>
          <Text style={cardStyles.avatarText}>{initials}</Text>
        </View>
        <View style={cardStyles.meta}>
          <Text style={cardStyles.name}>{review.reviewerName}</Text>
          <Text style={cardStyles.date}>{formatReviewDate(review.createdAt)}</Text>
        </View>
        <StarRow rating={review.rating} size={13} />
      </View>
      {review.reviewText ? (
        <Text style={cardStyles.text}>{review.reviewText}</Text>
      ) : null}
      {/* Sub-rating pills */}
      {(review.communicationRating ||
        review.accuracyRating ||
        review.punctualityRating ||
        review.cleanlinessRating) && (
        <View style={cardStyles.pills}>
          {review.communicationRating ? (
            <View style={cardStyles.pill}>
              <Text style={cardStyles.pillText}>
                Chat {review.communicationRating}★
              </Text>
            </View>
          ) : null}
          {review.accuracyRating ? (
            <View style={cardStyles.pill}>
              <Text style={cardStyles.pillText}>
                Accuracy {review.accuracyRating}★
              </Text>
            </View>
          ) : null}
          {review.punctualityRating ? (
            <View style={cardStyles.pill}>
              <Text style={cardStyles.pillText}>
                Punctuality {review.punctualityRating}★
              </Text>
            </View>
          ) : null}
          {review.cleanlinessRating ? (
            <View style={cardStyles.pill}>
              <Text style={cardStyles.pillText}>
                Cleanliness {review.cleanlinessRating}★
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    gap: 10,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.separator,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.tintLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  date: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  text: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 20,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pill: {
    backgroundColor: C.backgroundSecondary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  pillText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
});

// ─── Main exported component ──────────────────────────────────────────────────

interface Props {
  listingId?: string;
  userId?: string;
  showDistribution?: boolean;
  maxCards?: number;
}

export function ReviewsSection({
  listingId,
  userId,
  showDistribution = true,
  maxCards = 5,
}: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        const data = listingId
          ? await getListingReviews(listingId)
          : userId
          ? await getUserReviews(userId)
          : null;

        if (!cancelled && data) {
          setReviews(data.reviews);
          setSummary(data.summary);
        }
      } catch {
        // silently fail — reviews are non-critical
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [listingId, userId]);

  if (loading) {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={C.tint} />
      </View>
    );
  }

  const hasReviews = reviews.length > 0;

  return (
    <View style={styles.container}>
      {/* Header row */}
      <View style={styles.summaryRow}>
        <Text style={styles.sectionTitle}>Reviews</Text>
        {hasReviews && summary && (
          <View style={styles.avgBadge}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.avgText}>
              {summary.averageRating.toFixed(1)}
            </Text>
            <Text style={styles.totalText}>({summary.total})</Text>
          </View>
        )}
      </View>

      {!hasReviews ? (
        <View style={styles.empty}>
          <Ionicons name="star-outline" size={32} color={C.textTertiary} />
          <Text style={styles.emptyText}>No reviews yet</Text>
        </View>
      ) : (
        <>
          {/* Distribution chart */}
          {showDistribution && summary && (
            <View style={styles.distributionCard}>
              {/* Big average */}
              <View style={styles.avgBlock}>
                <Text style={styles.bigAvg}>
                  {summary.averageRating.toFixed(1)}
                </Text>
                <StarRow rating={summary.averageRating} size={18} />
                <Text style={styles.totalLabel}>
                  {summary.total} review{summary.total !== 1 ? "s" : ""}
                </Text>
              </View>
              {/* Bars: 5 down to 1 */}
              <View style={styles.barsBlock}>
                {[5, 4, 3, 2, 1].map((s) => (
                  <DistributionBar
                    key={s}
                    star={s}
                    count={summary.distribution[s] ?? 0}
                    total={summary.total}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Review cards */}
          <View>
            {reviews.slice(0, maxCards).map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
            {reviews.length > maxCards && (
              <Text style={styles.moreText}>
                + {reviews.length - maxCards} more reviews
              </Text>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  loadingRow: {
    paddingVertical: 20,
    alignItems: "center",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  avgBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFBEB",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  avgText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  totalText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  distributionCard: {
    flexDirection: "row",
    gap: 16,
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: C.cardBorder,
    alignItems: "center",
  },
  avgBlock: {
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  bigAvg: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: C.text,
    lineHeight: 40,
  },
  totalLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    textAlign: "center",
  },
  barsBlock: {
    flex: 1,
    gap: 6,
  },
  empty: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 24,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  moreText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    paddingTop: 10,
  },
});
