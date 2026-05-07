const getBase = () => {
  const host = process.env.EXPO_PUBLIC_API_URL ?? "";
  return host.replace(/\/+$/, "");
};

export interface Review {
  id: string;
  listingId: string;
  listingTitle: string;
  reviewerId: string;
  reviewerName: string;
  revieweeId: string;
  revieweeName: string;
  reviewerRole: string;
  rating: number;
  communicationRating: number | null;
  accuracyRating: number | null;
  punctualityRating: number | null;
  cleanlinessRating: number | null;
  reviewText: string | null;
  isHidden: boolean;
  moderationStatus: string;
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

export async function checkEligibility(
  listingId: string,
  reviewerId: string
): Promise<boolean> {
  const url = new URL(`${getBase()}/api/reviews/eligibility`);
  url.searchParams.set("listingId", listingId);
  url.searchParams.set("reviewerId", reviewerId);
  const res = await fetch(url.toString());
  if (!res.ok) return false;
  const data = await res.json();
  return data.eligible === true;
}

export async function submitReview(body: {
  listingId: string;
  listingTitle: string;
  reviewerId: string;
  reviewerName: string;
  revieweeId: string;
  revieweeName: string;
  reviewerRole?: "renter" | "owner";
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

export function starLabel(n: number): string {
  return "★".repeat(n) + "☆".repeat(5 - n);
}
