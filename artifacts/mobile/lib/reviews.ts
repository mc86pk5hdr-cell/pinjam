const getBase = () => {
  const host = process.env.EXPO_PUBLIC_API_URL ?? "";
  return host.replace(/\/+$/, "");
};

export interface Review {
  id: string;
  bookingId: string;
  listingId: string;
  listingTitle: string;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: string;
  revieweeId: string;
  revieweeName: string;
  rating: number;
  communicationRating: number | null;
  accuracyRating: number | null;
  punctualityRating: number | null;
  cleanlinessRating: number | null;
  reviewText: string | null;
  createdAt: string;
}

export interface ReviewSummary {
  total: number;
  averageRating: number;
  distribution: Record<number, number>;
}

export interface ReviewsResponse {
  reviews: Review[];
  summary: ReviewSummary;
}

/**
 * Check if a user is eligible to review a specific booking.
 * Eligible = booking is confirmed + reviewer is a participant + no existing review.
 */
export async function checkBookingEligibility(
  bookingId: string,
  reviewerId: string
): Promise<{ eligible: boolean; reason?: string }> {
  const url = new URL(`${getBase()}/api/reviews/eligibility`);
  url.searchParams.set("bookingId", bookingId);
  url.searchParams.set("reviewerId", reviewerId);
  const res = await fetch(url.toString());
  if (!res.ok) return { eligible: false };
  return res.json();
}

/**
 * Submit a review for a confirmed booking.
 * The server derives revieweeId and reviewerRole from the booking — not trusted from client.
 */
export async function submitReview(body: {
  bookingId: string;
  reviewerId: string;
  reviewerName: string;
  revieweeName: string;
  rating: number;
  communicationRating?: number;
  accuracyRating?: number;
  punctualityRating?: number;
  cleanlinessRating?: number;
  reviewText?: string;
}): Promise<Review> {
  const res = await fetch(`${getBase()}/api/reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Failed to submit review");
  }
  return res.json();
}

export async function getListingReviews(
  listingId: string
): Promise<ReviewsResponse> {
  const url = new URL(`${getBase()}/api/reviews`);
  url.searchParams.set("listingId", listingId);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Failed to load reviews");
  return res.json();
}

export async function getUserReviews(
  userId: string,
  role: "reviewee" | "reviewer" = "reviewee"
): Promise<ReviewsResponse> {
  const url = new URL(`${getBase()}/api/reviews`);
  url.searchParams.set("userId", userId);
  url.searchParams.set("role", role);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Failed to load reviews");
  return res.json();
}

export function formatReviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
