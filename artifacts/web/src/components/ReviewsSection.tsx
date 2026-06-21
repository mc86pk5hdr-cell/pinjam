import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { apiUrl } from "@/lib/api";

interface Review {
  id: string;
  reviewerName: string;
  reviewerRole?: string;
  rating: number;
  reviewText: string | null;
  createdAt: string;
}

interface ReviewSummary {
  total: number;
  averageRating: number;
  distribution: Record<number, number>;
}

interface ReviewsSectionProps {
  /** User whose received reviews are shown. */
  userId: string;
  /** Heading shown above the reviews (e.g. "Reviews" or "Reviews about you"). */
  title?: string;
}

export function ReviewsSection({ userId, title = "Reviews" }: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(apiUrl(`/reviews?userId=${encodeURIComponent(userId)}`))
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.reviews)) setReviews(data.reviews);
        if (data?.summary) setSummary(data.summary);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="bg-card border border-card-border rounded-2xl p-6">
        <div className="h-5 w-32 bg-muted rounded animate-pulse" />
      </div>
    );
  }

  const total = summary?.total ?? reviews.length;

  return (
    <div className="bg-card border border-card-border rounded-2xl p-6">
      <h2 className="text-base font-semibold text-foreground mb-4">
        {title} {total > 0 && <span className="text-muted-foreground font-normal">({total})</span>}
      </h2>

      {total === 0 ? (
        <p className="text-sm text-muted-foreground">No reviews yet.</p>
      ) : (
        <>
          {summary && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 mb-5">
              {/* Average */}
              <div className="flex items-center gap-3">
                <div className="text-4xl font-bold text-foreground">
                  {summary.averageRating.toFixed(1)}
                </div>
                <div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= Math.round(summary.averageRating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/40"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {summary.total} {summary.total === 1 ? "review" : "reviews"}
                  </p>
                </div>
              </div>

              {/* Distribution */}
              <div className="flex-1 space-y-1 min-w-0 max-w-xs">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = summary.distribution[star] ?? 0;
                  const pct = summary.total > 0 ? (count / summary.total) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-3 text-muted-foreground">{star}</span>
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400 flex-shrink-0" />
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-5 text-right text-muted-foreground">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Review list */}
          <div className="space-y-3 divide-y divide-border">
            {reviews.map((r) => (
              <div key={r.id} className="pt-3 first:pt-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">{r.reviewerName}</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {r.reviewText && (
                  <p className="text-sm text-muted-foreground leading-relaxed">{r.reviewText}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
