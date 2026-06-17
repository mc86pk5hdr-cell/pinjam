import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { Check, X, Clock, AlertCircle, ShieldCheck, ExternalLink } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { apiUrl, imageUrl } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { formatListingPrice } from "@workspace/shared";
import type { RentalPricingType } from "@workspace/shared";

type ModStatus = "pending" | "approved" | "rejected";

interface AdminListingImage {
  objectPath: string;
  isCover?: boolean;
}

interface AdminListing {
  id: string;
  title: string;
  description: string;
  category: string;
  rentalPricingType: string;
  rentalPrice: number;
  location: string;
  imageColor: string;
  ownerId: string;
  ownerName: string;
  status: string;
  moderationStatus: ModStatus;
  rejectionReason: string | null;
  createdAt: number;
  images?: AdminListingImage[];
}

const TABS: { key: ModStatus; label: string; icon: React.ReactNode }[] = [
  { key: "pending", label: "Pending", icon: <Clock className="w-4 h-4" /> },
  { key: "approved", label: "Approved", icon: <Check className="w-4 h-4" /> },
  { key: "rejected", label: "Rejected", icon: <AlertCircle className="w-4 h-4" /> },
];

export default function AdminListingsPage() {
  const [tab, setTab] = useState<ModStatus>("pending");
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token
      ? { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }
      : { "Content-Type": "application/json" };
  }, []);

  const fetchListings = useCallback(async (status: ModStatus) => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(apiUrl(`/admin/listings?status=${status}`), { headers });
      if (!res.ok) throw new Error("Failed to load listings");
      const data = await res.json();
      setListings(data.listings ?? []);
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchListings(tab);
  }, [tab, fetchListings]);

  const approve = async (id: string) => {
    setBusy(id);
    try {
      const headers = await authHeaders();
      const res = await fetch(apiUrl(`/admin/listings/${id}/approve`), { method: "POST", headers });
      if (res.ok) setListings((prev) => prev.filter((l) => l.id !== id));
    } finally {
      setBusy(null);
    }
  };

  const submitReject = async () => {
    if (!rejectId) return;
    if (rejectReason.trim().length < 3) {
      setRejectError("Please provide a reason (at least 3 characters).");
      return;
    }
    setBusy(rejectId);
    try {
      const headers = await authHeaders();
      const res = await fetch(apiUrl(`/admin/listings/${rejectId}/reject`), {
        method: "POST",
        headers,
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      if (res.ok) {
        setListings((prev) => prev.filter((l) => l.id !== rejectId));
        setRejectId(null);
        setRejectReason("");
        setRejectError("");
      } else {
        setRejectError("Could not reject listing. Try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const coverFor = (l: AdminListing) => {
    const cover = l.images?.find((i) => i.isCover) ?? l.images?.[0];
    return cover ? imageUrl(cover.objectPath) : null;
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-6">
          <ShieldCheck className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Listing Review</h1>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                tab === t.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : listings.length === 0 ? (
          <div className="bg-card border border-card-border rounded-xl p-12 text-center">
            <p className="text-sm text-muted-foreground">No {tab} listings.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {listings.map((l) => {
              const cover = coverFor(l);
              return (
                <div key={l.id} className="bg-card border border-card-border rounded-xl p-4">
                  <div className="flex gap-4">
                    <div
                      className="w-20 h-20 rounded-lg flex-shrink-0 overflow-hidden bg-muted"
                      style={{ backgroundColor: l.imageColor + "22" }}
                    >
                      {cover && <img src={cover} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link href={`/listing/${l.id}`}>
                            <p className="text-sm font-semibold text-foreground hover:text-primary transition-colors inline-flex items-center gap-1 cursor-pointer">
                              {l.title}
                              <ExternalLink className="w-3 h-3" />
                            </p>
                          </Link>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatListingPrice(l.rentalPrice, l.rentalPricingType as RentalPricingType)}
                            {" · "}
                            {l.location}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">by {l.ownerName}</p>
                        </div>
                        <span className="text-[11px] text-muted-foreground/70 flex-shrink-0">
                          {new Date(l.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{l.description}</p>

                      {l.moderationStatus === "rejected" && l.rejectionReason && (
                        <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                          <span className="font-medium">Rejected:</span> {l.rejectionReason}
                        </p>
                      )}

                      {tab !== "approved" && (
                        <div className="flex gap-2 mt-3">
                          <Button
                            size="sm"
                            onClick={() => approve(l.id)}
                            disabled={busy === l.id}
                            className="h-8 gap-1.5 bg-green-600 hover:bg-green-700 text-white"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                          {tab === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRejectId(l.id);
                                setRejectReason("");
                                setRejectError("");
                              }}
                              disabled={busy === l.id}
                              className="h-8 gap-1.5 border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-400"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject modal */}
      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={() => setRejectId(null)}>
          <div className="bg-card border border-border rounded-2xl p-5 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-foreground mb-1">Reject listing</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Let the seller know why. They'll be notified and can edit and resubmit.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => { setRejectReason(e.target.value); setRejectError(""); }}
              rows={4}
              autoFocus
              placeholder="e.g. Photos are blurry, or the item isn't allowed on Pinjam…"
              maxLength={1000}
              className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
            />
            {rejectError && <p className="text-xs text-destructive mt-1.5">{rejectError}</p>}
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setRejectId(null)}>Cancel</Button>
              <Button
                onClick={submitReject}
                disabled={busy === rejectId}
                className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
              >
                {busy === rejectId ? (
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <X className="w-4 h-4" />
                )}
                Reject listing
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
