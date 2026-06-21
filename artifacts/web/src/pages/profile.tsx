import { useState, useMemo } from "react";
import { useLocation, Link } from "wouter";
import { getStatesForCountry, getCitiesForState, COUNTRIES } from "@/lib/countries";
import { Edit2, Check, Trash2, LogOut, Package, Star, Grid, Pencil, Clock, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Countdown } from "@/components/Countdown";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ReviewsSection } from "@/components/ReviewsSection";
import { itemStatusBadge, itemStatusLabel } from "@/lib/itemStatus";
import { apiUrl } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { formatListingPrice } from "@workspace/shared";
import type { RentalPricingType } from "@workspace/shared";

async function authHeaders(): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers: Record<string, string> = {};
  if (session?.access_token) {
    headers["Authorization"] = `Bearer ${session.access_token}`;
  }
  return headers;
}

function resolveStateIso(countryName: string, stateName: string): string {
  if (!stateName) return "";
  const states = getStatesForCountry(countryName);
  const match = states.find((s) => s.name === stateName || s.isoCode === stateName);
  return match?.isoCode ?? "";
}

export default function ProfilePage() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { myListings, myRentals, deleteListing, refreshMyListings, refreshListings } = useListings();
  const [, navigate] = useLocation();

  const [listingActionId, setListingActionId] = useState<string | null>(null);
  const [listingActionError, setListingActionError] = useState<string | null>(null);

  const setListingStatus = async (
    listingId: string,
    status: "available" | "unavailable" | "lost_damaged"
  ) => {
    setListingActionError(null);
    setListingActionId(listingId);
    try {
      const headers = await authHeaders();
      const r = await fetch(apiUrl(`/listings/${listingId}/status`), {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error ?? "Could not update status");
      }
      await Promise.all([refreshMyListings(), refreshListings()]);
    } catch (e: any) {
      setListingActionError(e.message ?? "Could not update status");
    } finally {
      setListingActionId(null);
    }
  };

  const confirmReturn = async (bookingId: string) => {
    setListingActionError(null);
    setListingActionId(bookingId);
    try {
      const headers = await authHeaders();
      const r = await fetch(apiUrl(`/bookings/${bookingId}/confirm-return`), {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error ?? "Could not confirm return");
      }
      await Promise.all([refreshMyListings(), refreshListings()]);
    } catch (e: any) {
      setListingActionError(e.message ?? "Could not confirm return");
    } finally {
      setListingActionId(null);
    }
  };

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.full_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [phone, setPhone] = useState(profile?.phone_number ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [stateVal, setStateVal] = useState(profile?.state ?? "");
  const [stateIso, setStateIso] = useState(() => resolveStateIso(profile?.country ?? "", profile?.state ?? ""));
  const [postalCode, setPostalCode] = useState(profile?.postal_code ?? "");
  const [country, setCountry] = useState(profile?.country ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  // Eligibility for verification: identity essentials present.
  const canVerify = Boolean(
    profile?.full_name?.trim() &&
      profile?.phone_number?.trim() &&
      profile?.profile_photo
  );

  const handleGetVerified = async () => {
    if (!canVerify) return;
    setVerifyError("");
    setVerifying(true);
    try {
      await updateProfile({ is_verified: true });
    } catch (e: any) {
      setVerifyError(e.message ?? "Could not verify your profile");
    } finally {
      setVerifying(false);
    }
  };

  const stateOptions = useMemo(() => getStatesForCountry(country), [country]);
  const cityOptions = useMemo(
    () => (stateIso ? getCitiesForState(country, stateIso) : []),
    [country, stateIso]
  );

  const handleCountryChange = (val: string) => {
    setCountry(val);
    setStateVal("");
    setStateIso("");
    setCity("");
  };

  const handleStateChange = (val: string) => {
    const found = stateOptions.find((s) => s.isoCode === val);
    setStateIso(val);
    setStateVal(found?.name ?? val);
    setCity("");
  };

  if (!user) {
    navigate("/auth/login?redirect=/profile");
    return null;
  }

  const initials = (profile?.full_name ?? user.email ?? "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const joinedDate = profile?.joined_date
    ? new Date(profile.joined_date).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  const handleSave = async () => {
    setSaveError("");
    setSaving(true);
    try {
      await updateProfile({
        full_name: name.trim(),
        bio: bio.trim(),
        phone_number: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateVal.trim(),
        postal_code: postalCode.trim(),
        country: country.trim(),
      });
      setEditing(false);
    } catch (e: any) {
      setSaveError(e.message ?? "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await deleteListing(id);
      setDeleteConfirmId(null);
    } finally {
      setDeleting(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const startEditing = () => {
    const savedCountry = profile?.country ?? "";
    const savedState = profile?.state ?? "";
    setName(profile?.full_name ?? "");
    setBio(profile?.bio ?? "");
    setPhone(profile?.phone_number ?? "");
    setAddress(profile?.address ?? "");
    setPostalCode(profile?.postal_code ?? "");
    setCountry(savedCountry);
    const iso = resolveStateIso(savedCountry, savedState);
    setStateIso(iso);
    setStateVal(savedState);
    setCity(profile?.city ?? "");
    setEditing(true);
  };

  const inputCls = "w-full text-sm px-3 py-2 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30";

  const moderationBadge = (status?: string) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400">
          <Check className="w-3 h-3" /> Approved
        </span>
      );
    }
    if (status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400">
          <AlertCircle className="w-3 h-3" /> Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-500">
        <Clock className="w-3 h-3" /> Under review
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">My Profile</h1>
          <Button variant="outline" size="sm" onClick={handleSignOut} className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10">
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>

        {/* Profile card */}
        <div className="bg-card border border-card-border rounded-2xl p-6">
          <div className="flex items-start gap-5">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground text-xl font-bold flex items-center justify-center flex-shrink-0">
              {profile?.profile_photo ? (
                <img src={profile.profile_photo} alt="" className="w-16 h-16 rounded-full object-cover" />
              ) : initials}
            </div>

            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground font-medium mb-1 block">Full Name</label>
                    <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground font-medium mb-1 block">Phone</label>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
                  </div>

                  {/* Address section — country first */}
                  <div className="pt-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Address</p>
                    <div className="space-y-2">
                      {/* Country */}
                      <div>
                        <label className="text-xs text-muted-foreground font-medium mb-1 block">Country</label>
                        <select
                          value={country}
                          onChange={(e) => handleCountryChange(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Select a country</option>
                          {COUNTRIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>

                      {/* Street Address */}
                      <div>
                        <label className="text-xs text-muted-foreground font-medium mb-1 block">Street Address</label>
                        <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
                      </div>

                      {/* State / Province + City */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-muted-foreground font-medium mb-1 block">State / Province</label>
                          {stateOptions.length > 0 ? (
                            <select
                              value={stateIso}
                              onChange={(e) => handleStateChange(e.target.value)}
                              className={inputCls}
                            >
                              <option value="">Select state</option>
                              {stateOptions.map((s) => (
                                <option key={s.isoCode} value={s.isoCode}>{s.name}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              value={stateVal}
                              onChange={(e) => { setStateVal(e.target.value); setStateIso(""); }}
                              className={inputCls}
                            />
                          )}
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground font-medium mb-1 block">City / Town</label>
                          {cityOptions.length > 0 ? (
                            <select
                              value={city}
                              onChange={(e) => setCity(e.target.value)}
                              className={inputCls}
                            >
                              <option value="">Select city</option>
                              {cityOptions.map((c) => (
                                <option key={c.name} value={c.name}>{c.name}</option>
                              ))}
                            </select>
                          ) : (
                            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
                          )}
                        </div>
                      </div>

                      {/* Postal code */}
                      <div>
                        <label className="text-xs text-muted-foreground font-medium mb-1 block">Postal / ZIP Code</label>
                        <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-muted-foreground font-medium mb-1 block">Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      rows={3}
                      className={`${inputCls} resize-none`}
                    />
                  </div>
                  {saveError && <p className="text-xs text-destructive">{saveError}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
                      {saving ? <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-foreground flex items-center gap-1.5">
                        {profile?.full_name ?? user.email}
                        {profile?.is_verified && <VerifiedBadge size="md" />}
                      </h2>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      {joinedDate && <p className="text-xs text-muted-foreground mt-0.5">Member since {joinedDate}</p>}
                      {profile?.phone_number && <p className="text-xs text-muted-foreground mt-0.5">{profile.phone_number}</p>}
                      {profile?.bio && <p className="text-sm text-muted-foreground mt-2">{profile.bio}</p>}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={startEditing}
                      className="gap-1.5 flex-shrink-0"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-border">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Grid className="w-4 h-4 text-primary" />
              </div>
              <p className="text-xl font-bold text-foreground">{myListings.length}</p>
              <p className="text-xs text-muted-foreground">Listings</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Package className="w-4 h-4 text-green-500" />
              </div>
              <p className="text-xl font-bold text-foreground">{myRentals.length}</p>
              <p className="text-xs text-muted-foreground">Rentals</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Star className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-xl font-bold text-foreground">
                {(profile?.average_rating ?? 0) > 0 ? profile!.average_rating.toFixed(1) : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Rating</p>
            </div>
          </div>
        </div>

        {/* Get verified */}
        {!profile?.is_verified && (
          <div className="bg-card border border-card-border rounded-2xl p-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0">
                <VerifiedBadge size="md" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-semibold text-foreground">Get verified</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Verified profiles earn a blue badge and build trust with renters.
                </p>
                {!canVerify && (
                  <p className="text-xs text-muted-foreground mt-2">
                    To verify, add your full name, phone number and a profile photo.
                  </p>
                )}
                {verifyError && <p className="text-xs text-destructive mt-2">{verifyError}</p>}
                <Button
                  size="sm"
                  className="mt-3 gap-1.5"
                  disabled={!canVerify || verifying}
                  onClick={handleGetVerified}
                >
                  {verifying ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Verify my profile
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Reviews */}
        <ReviewsSection userId={user.id} title="Reviews about you" />

        {/* My Listings */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-foreground">My Listings ({myListings.length})</h2>
            <Link href="/add-listing">
              <Button size="sm" className="gap-1.5">+ Add listing</Button>
            </Link>
          </div>

          {myListings.length === 0 ? (
            <div className="bg-card border border-card-border rounded-xl p-8 text-center">
              <p className="text-sm text-muted-foreground mb-3">You haven't listed anything yet</p>
              <Link href="/add-listing">
                <Button size="sm">List your first item</Button>
              </Link>
            </div>
          ) : (
            <div className="bg-card border border-card-border rounded-xl overflow-hidden divide-y divide-border">
              {myListings.map((listing) => (
                <div key={listing.id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex-shrink-0"
                      style={{ backgroundColor: listing.imageColor + "22" }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/listing/${listing.id}`}>
                          <p className="text-sm font-medium text-foreground hover:text-primary transition-colors line-clamp-1 cursor-pointer">
                            {listing.title}
                          </p>
                        </Link>
                        {moderationBadge(listing.moderationStatus)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>
                          {formatListingPrice(listing.rentalPrice, listing.rentalPricingType as RentalPricingType)}
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full ${itemStatusBadge(listing.status)}`}
                        >
                          {itemStatusLabel(listing.status)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {deleteConfirmId === listing.id ? (
                        <>
                          <span className="text-xs text-muted-foreground">Delete?</span>
                          <button onClick={() => setDeleteConfirmId(null)} className="text-xs text-muted-foreground hover:text-foreground">No</button>
                          <button
                            onClick={() => handleDelete(listing.id)}
                            disabled={deleting === listing.id}
                            className="text-xs text-destructive hover:underline font-medium"
                          >
                            {deleting === listing.id ? "…" : "Yes"}
                          </button>
                        </>
                      ) : (
                        <>
                          <Link href={`/listing/${listing.id}/edit`}>
                            <button className="text-muted-foreground hover:text-primary transition-colors" title="Edit listing">
                              <Pencil className="w-4 h-4" />
                            </button>
                          </Link>
                          <button
                            onClick={() => setDeleteConfirmId(listing.id)}
                            className="text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete listing"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Active rental: live countdown + verify return */}
                  {listing.activeBooking && (
                    <div className="mt-2.5 bg-muted/40 border border-border rounded-lg px-3 py-2.5 space-y-2">
                      <Countdown
                        dueDate={listing.activeBooking.endDate}
                        totalAmount={listing.activeBooking.totalAmount}
                        replacementValue={listing.replacementValue}
                      />
                      {listing.activeBooking.lateFee > 0 && (
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">
                          Accrued late fee: ${listing.activeBooking.lateFee.toFixed(2)}
                        </p>
                      )}
                      {listing.status === "return_pending" && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs text-purple-600 dark:text-purple-400">
                            Renter marked this returned.
                          </span>
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            disabled={listingActionId === listing.activeBooking.id}
                            onClick={() => confirmReturn(listing.activeBooking!.id)}
                          >
                            {listingActionId === listing.activeBooking.id ? "…" : "Confirm return"}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Manual availability controls (only when not actively rented) */}
                  {!listing.activeBooking &&
                    listing.moderationStatus === "approved" && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        {listing.status !== "available" && (
                          <button
                            onClick={() => setListingStatus(listing.id, "available")}
                            disabled={listingActionId === listing.id}
                            className="text-xs px-2 py-1 rounded-md border border-border hover:bg-muted text-green-700 dark:text-green-400"
                          >
                            Mark available
                          </button>
                        )}
                        {listing.status !== "unavailable" && (
                          <button
                            onClick={() => setListingStatus(listing.id, "unavailable")}
                            disabled={listingActionId === listing.id}
                            className="text-xs px-2 py-1 rounded-md border border-border hover:bg-muted text-muted-foreground"
                          >
                            Mark unavailable
                          </button>
                        )}
                        {listing.status !== "lost_damaged" && (
                          <button
                            onClick={() => setListingStatus(listing.id, "lost_damaged")}
                            disabled={listingActionId === listing.id}
                            className="text-xs px-2 py-1 rounded-md border border-border hover:bg-muted text-red-700 dark:text-red-400"
                          >
                            Mark lost/damaged
                          </button>
                        )}
                      </div>
                    )}

                  {listingActionError && listingActionId === null && (
                    <p className="mt-1.5 text-xs text-destructive">{listingActionError}</p>
                  )}

                  {listing.moderationStatus === "rejected" && (
                    <div className="mt-2.5 bg-red-50 border border-red-200 dark:bg-red-500/10 dark:border-red-500/30 rounded-lg px-3 py-2.5">
                      <p className="text-xs font-medium text-red-700 dark:text-red-400 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        This listing was rejected
                      </p>
                      {listing.rejectionReason && (
                        <p className="text-xs text-red-600/90 dark:text-red-400/80 mt-1">
                          Reason: {listing.rejectionReason}
                        </p>
                      )}
                      <Link href={`/listing/${listing.id}/edit`}>
                        <Button size="sm" variant="outline" className="mt-2 h-7 text-xs gap-1 border-red-300 text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:text-red-400">
                          <Pencil className="w-3 h-3" />
                          Edit & resubmit
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
