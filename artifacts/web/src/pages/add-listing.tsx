import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Upload, X, Star, ChevronLeft, ChevronRight, Check, MapPin, Pencil, Info, Clock, Sparkles, Loader2 } from "lucide-react";
import { ALL_CATEGORIES, PRICING_TYPES } from "@workspace/shared";
import type { RentalPricingType } from "@workspace/shared";
import { useListings } from "@/context/ListingsContext";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { LocationPickerModal } from "@/components/LocationPickerModal";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

interface UploadedFile {
  file: File;
  preview: string;
  progress: number;
  objectPath: string | null;
  error: string | null;
}

const MAX_IMAGES = 10;
const MAX_SIZE_MB = 10;
const TOTAL_STEPS = 3;

const STEP_LABELS = ["Photos", "Details", "Pricing"];

async function compressImage(file: File, maxPx = 1280, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxPx || height > maxPx) {
        if (width > height) {
          height = Math.round((height * maxPx) / width);
          width = maxPx;
        } else {
          width = Math.round((width * maxPx) / height);
          height = maxPx;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}

async function uploadFile(
  file: File,
  token: string | null,
  onProgress: (p: number) => void
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const metaRes = await fetch(apiUrl("/storage/uploads/request-url"), {
    method: "POST",
    headers,
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
  });
  if (!metaRes.ok) throw new Error("Could not get upload URL");
  const { uploadURL, objectPath } = await metaRes.json();

  onProgress(30);
  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploadRes.ok) throw new Error("Upload failed");
  onProgress(100);
  return objectPath as string;
}

export default function AddListingPage() {
  const { user, profile } = useAuth();
  const { addListing } = useListings();
  const [, navigate] = useLocation();

  const [step, setStep] = useState(1);

  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [coverId, setCoverId] = useState<number>(0);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [pricingType, setPricingType] = useState<RentalPricingType>("daily");
  const [price, setPrice] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiSuggested, setAiSuggested] = useState(false);

  const handleAiSuggest = async () => {
    const coverFile = files[coverId]?.file;
    if (!coverFile) return;
    setAiLoading(true);
    setAiError("");
    try {
      const imageBase64 = await compressImage(coverFile);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(apiUrl("/ai/suggest-listing"), {
        method: "POST",
        headers,
        body: JSON.stringify({ imageBase64, mimeType: "image/jpeg" }),
      });
      const data = await res.json() as { title?: string; category?: string; description?: string; error?: string };
      if (data.error) {
        setAiError(data.error);
      } else {
        if (data.title) setTitle(data.title);
        if (data.category) setCategory(data.category);
        if (data.description) setDescription(data.description);
        setAiSuggested(true);
      }
    } catch {
      setAiError("Could not connect to AI. Please fill in the details manually.");
    } finally {
      setAiLoading(false);
    }
  };

  if (!user) {
    navigate("/auth/login?redirect=/add-listing");
    return null;
  }

  const handleFiles = (inputFiles: FileList | null) => {
    if (!inputFiles) return;
    const toAdd = Array.from(inputFiles).slice(0, MAX_IMAGES - files.length);
    const newFiles: UploadedFile[] = toAdd
      .filter((f) => f.type.startsWith("image/") && f.size <= MAX_SIZE_MB * 1024 * 1024)
      .map((f) => ({
        file: f,
        preview: URL.createObjectURL(f),
        progress: 0,
        objectPath: null,
        error: null,
      }));
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      const next = prev.filter((_, i) => i !== index);
      if (coverId >= next.length) setCoverId(0);
      return next;
    });
  };

  const step1Valid = files.length >= 1;
  const step2Valid = title.trim().length >= 3 && description.trim().length >= 10 && !!category && location.trim().length >= 2;
  const step3Valid = parseFloat(price) > 0;

  const canNext =
    (step === 1 && step1Valid) ||
    (step === 2 && step2Valid) ||
    (step === 3 && step3Valid);

  const stepHint = (() => {
    if (step === 1 && !step1Valid) return "Add at least 1 photo to continue.";
    if (step === 2 && !step2Valid) {
      if (title.trim().length < 3) return "Title must be at least 3 characters.";
      if (description.trim().length < 10)
        return `Description must be at least 10 characters (currently ${description.trim().length}).`;
      if (!category) return "Select a category to continue.";
      if (location.trim().length < 2) return "Set your location to continue.";
    }
    if (step === 3 && !step3Valid) return "Enter a price greater than 0 to continue.";
    return "";
  })();

  const handleSubmit = async () => {
    if (!step3Valid) return;
    if (!isProfileComplete(profile)) {
      setMissingFields(missingProfileFields(profile));
      setShowProfileModal(true);
      return;
    }
    setSubmitting(true);
    setError("");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? null;

      const uploaded: (string | null)[] = await Promise.all(
        files.map(async (f, idx) => {
          try {
            const objectPath = await uploadFile(f.file, token, (p) => {
              setFiles((prev) => {
                const next = [...prev];
                next[idx] = { ...next[idx], progress: p };
                return next;
              });
            });
            setFiles((prev) => {
              const next = [...prev];
              next[idx] = { ...next[idx], objectPath };
              return next;
            });
            return objectPath;
          } catch (err: any) {
            setFiles((prev) => {
              const next = [...prev];
              next[idx] = { ...next[idx], error: err.message ?? "Upload failed" };
              return next;
            });
            return null;
          }
        })
      );

      const validPaths = uploaded.filter((p): p is string => p !== null);
      if (validPaths.length === 0) throw new Error("All image uploads failed");

      const images = validPaths.map((objectPath, i) => ({
        objectPath,
        isCover: i === coverId,
        sortOrder: i,
      }));

      const catDef = ALL_CATEGORIES.find((c) => c.slug === category);
      const listingId: string = await addListing(
        {
          title: title.trim(),
          description: description.trim(),
          category,
          rentalPricingType: pricingType,
          rentalPrice: parseFloat(price),
          location: location.trim(),
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          imageColor: catDef?.color ?? "#6366F1",
          images,
          status: "available",
        },
        token
      );

      try {
        const imgHeaders: Record<string, string> = { "Content-Type": "application/json" };
        if (token) imgHeaders["Authorization"] = `Bearer ${token}`;
        await fetch(apiUrl(`/listings/${listingId}/images`), {
          method: "POST",
          headers: imgHeaders,
          body: JSON.stringify({ images }),
        });
      } catch {}

      setSubmitted(true);
    } catch (err: any) {
      if (Array.isArray(err?.missingFields) && err.missingFields.length > 0) {
        setMissingFields(err.missingFields);
        setShowProfileModal(true);
      } else {
        setError(err.message ?? "Failed to create listing");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-500/15 flex items-center justify-center mx-auto mb-5">
            <Clock className="w-8 h-8 text-amber-600 dark:text-amber-500" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">Listing under review</h1>
          <p className="text-sm text-muted-foreground leading-relaxed mb-8">
            Thanks for posting! Our team reviews every new listing before it goes
            live. You'll get a notification once it's approved — usually within a
            few hours. You can track its status anytime in your profile.
          </p>
          <div className="flex flex-col gap-2.5">
            <Button onClick={() => navigate("/profile")} size="lg" className="w-full">
              View my listings
            </Button>
            <Button variant="outline" onClick={() => navigate("/")} size="lg" className="w-full">
              Back to explore
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <CompleteProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        missing={missingFields}
      />
      <LocationPickerModal
        open={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onConfirm={(area, c) => {
          setLocation(area);
          setCoords(c ?? null);
        }}
        initialValue={location}
      />
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 py-6">
        <button onClick={() => navigate("/")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>

        <h1 className="text-2xl font-bold text-foreground mb-6">List an Item</h1>

        {/* Step indicator */}
        <div className="flex items-center gap-0 mb-8">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const done = n < step;
            const active = n === step;
            return (
              <div key={n} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                    done ? "bg-primary text-primary-foreground" :
                    active ? "bg-primary text-primary-foreground ring-4 ring-primary/20" :
                    "bg-muted text-muted-foreground"
                  }`}>
                    {done ? <Check className="w-4 h-4" /> : n}
                  </div>
                  <span className={`text-xs font-medium ${active ? "text-primary" : "text-muted-foreground"}`}>{label}</span>
                </div>
                {i < TOTAL_STEPS - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 mb-4 transition-all ${done ? "bg-primary" : "bg-border"}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* ─── Step 1: Photos ───────────────────────────────────────── */}
        {step === 1 && (
          <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">Add Photos</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Add up to {MAX_IMAGES} photos. At least 1 is required. Tap ★ to set cover.</p>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {files.map((f, i) => (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-muted border-2 border-transparent group">
                  <img src={f.preview} alt="" className="w-full h-full object-cover" />
                  {f.progress > 0 && f.progress < 100 && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <div className="w-8 h-8 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    </div>
                  )}
                  {f.error && (
                    <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
                      <span className="text-xs text-destructive font-medium text-center px-1">Failed</span>
                    </div>
                  )}
                  {i === coverId && (
                    <div className="absolute bottom-1 left-1 bg-primary text-white text-xs px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-white" />
                      Cover
                    </div>
                  )}
                  <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {i !== coverId && (
                      <button type="button" onClick={() => setCoverId(i)} className="w-6 h-6 bg-primary rounded-full flex items-center justify-center" title="Set as cover">
                        <Star className="w-3 h-3 text-white" />
                      </button>
                    )}
                    <button type="button" onClick={() => removeFile(i)} className="w-6 h-6 bg-black/60 rounded-full flex items-center justify-center">
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                </div>
              ))}
              {files.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border-2 border-dashed border-border hover:border-primary/50 bg-muted/50 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Add</span>
                </button>
              )}
            </div>

            <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />

            {files.length === 0 && (
              <p className="text-xs text-destructive">At least 1 photo is required to continue</p>
            )}
          </div>
        )}

        {/* ─── Step 2: Details ──────────────────────────────────────── */}
        {step === 2 && (
          <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Item Details</h2>
              {files.length > 0 && (
                <button
                  type="button"
                  onClick={handleAiSuggest}
                  disabled={aiLoading}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-muted hover:bg-secondary transition-colors disabled:opacity-50"
                >
                  {aiLoading
                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Analyzing…</>
                    : <><Sparkles className="w-3.5 h-3.5" />Suggest with AI</>}
                </button>
              )}
            </div>

            {aiSuggested && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-muted border border-border text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
                  AI suggestion — feel free to edit anything below
                </span>
                <button type="button" onClick={() => setAiSuggested(false)} className="hover:text-foreground transition-colors flex-shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {aiError && (
              <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                {aiError}
              </p>
            )}

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Title <span className="text-destructive">*</span></label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sony A7III Camera Kit"
                maxLength={80}
                autoFocus
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{title.length}/80</p>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Description <span className="text-destructive">*</span></label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your item, its condition, what's included…"
                rows={4}
                maxLength={1000}
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
              />
              <p className={`text-xs mt-1 text-right ${description.trim().length > 0 && description.trim().length < 10 ? "text-amber-600 dark:text-amber-500" : "text-muted-foreground"}`}>
                {description.trim().length < 10 ? `${description.length}/1000 · min 10 characters` : `${description.length}/1000`}
              </p>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Category <span className="text-destructive">*</span></label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm px-3 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              >
                <option value="">Select a category…</option>
                {ALL_CATEGORIES.filter((c) => !c.parent).map((c) => (
                  <optgroup key={c.slug} label={c.label}>
                    <option value={c.slug}>{c.label}</option>
                    {ALL_CATEGORIES.filter((sub) => sub.parent === c.slug).map((sub) => (
                      <option key={sub.slug} value={sub.slug}>{"\u00A0\u00A0"}{sub.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Location <span className="text-destructive">*</span></label>
              {location ? (
                <button
                  type="button"
                  onClick={() => setShowLocationModal(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-border bg-background hover:bg-muted text-sm transition-colors text-left"
                >
                  <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="flex-1 text-foreground">{location}</span>
                  <Pencil className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLocationModal(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-dashed border-border bg-background hover:bg-muted text-sm transition-colors"
                >
                  <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-muted-foreground">Set your general area…</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ─── Step 3: Pricing ──────────────────────────────────────── */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-foreground">Pricing</h2>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Pricing Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {PRICING_TYPES.map((pt) => (
                    <button
                      key={pt.value}
                      type="button"
                      onClick={() => setPricingType(pt.value)}
                      className={`py-2 px-3 rounded-lg border text-sm font-medium transition-all ${
                        pricingType === pt.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border hover:border-primary/50"
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  Price per {PRICING_TYPES.find((p) => p.value === pricingType)?.unit} <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">$</span>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    min="1"
                    step="0.01"
                    autoFocus
                    className="w-full text-sm pl-7 pr-4 py-2.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* Review summary */}
            <div className="bg-card border border-card-border rounded-2xl p-5 space-y-2">
              <h2 className="text-base font-semibold text-foreground mb-3">Review & Publish</h2>
              <div className="flex gap-3 items-center">
                <div className="w-12 h-12 rounded-xl bg-muted overflow-hidden flex-shrink-0">
                  {files[0] && <img src={files[0].preview} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground line-clamp-1">{title || "—"}</p>
                  <p className="text-xs text-muted-foreground">{location || "—"} · {ALL_CATEGORIES.find((c) => c.slug === category)?.label ?? "—"}</p>
                  <p className="text-xs font-medium text-primary mt-0.5">
                    ${price || "0"}/{PRICING_TYPES.find((p) => p.value === pricingType)?.unit ?? "day"}
                  </p>
                </div>
                <div className="text-xs text-muted-foreground">{files.length} photo{files.length !== 1 ? "s" : ""}</div>
              </div>
            </div>

            {error && (
              <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
                {error}
              </div>
            )}
          </div>
        )}

        {/* Validation hint */}
        {stepHint && (
          <p className="mt-6 text-xs text-amber-600 dark:text-amber-500 flex items-center justify-end gap-1.5">
            <Info className="w-3.5 h-3.5 flex-shrink-0" />
            {stepHint}
          </p>
        )}

        {/* Navigation buttons */}
        <div className={`flex justify-between gap-3 ${stepHint ? "mt-3" : "mt-6"}`}>
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)} className="gap-1.5">
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
          ) : (
            <div />
          )}

          {step < TOTAL_STEPS ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext} className="gap-1.5">
              Continue
              <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={!canNext || submitting} size="lg" className="gap-2">
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Publishing…
                </>
              ) : (
                "Publish Listing"
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
