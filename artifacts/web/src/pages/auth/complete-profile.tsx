import { useState, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { isProfileComplete } from "@/lib/profile";
import { Button } from "@/components/ui/button";
import { User, Phone, MapPin, Building, Globe, Hash } from "lucide-react";
import { getStatesForCountry, getCitiesForState, COUNTRIES } from "@/lib/countries";

function Field({
  label,
  icon: Icon,
  value,
  onChange,
  placeholder,
  type = "text",
  required = true,
}: {
  label: string;
  icon: React.ElementType;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1.5">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div className="relative">
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />
      </div>
    </div>
  );
}

function SelectField({
  label,
  icon: Icon,
  value,
  onChange,
  options,
  placeholder,
  required = true,
}: {
  label: string;
  icon: React.ElementType;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1.5">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div className="relative">
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary appearance-none"
        >
          <option value="">{placeholder ?? `Select ${label}`}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function CompleteProfilePage() {
  const { user, profile, loading, updateProfile, refreshProfile } = useAuth();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next") ?? "/";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [stateIso, setStateIso] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      navigate(`/auth/login?redirect=/auth/complete-profile?next=${encodeURIComponent(next)}`);
    }
  }, [loading, user, navigate, next]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setPhone(profile.phone_number ?? "");
      setAddress(profile.address ?? "");
      setPostalCode(profile.postal_code ?? "");
      const savedCountry = profile.country ?? "";
      setCountry(savedCountry);

      const savedState = profile.state ?? "";
      const states = getStatesForCountry(savedCountry);
      const matchedState = states.find((s) => s.name === savedState || s.isoCode === savedState);
      if (matchedState) {
        setStateVal(matchedState.name);
        setStateIso(matchedState.isoCode);
      } else {
        setStateVal(savedState);
        setStateIso("");
      }

      const savedCity = profile.city ?? "";
      setCity(savedCity);
    }
  }, [profile]);

  useEffect(() => {
    if (!loading && profile && isProfileComplete(profile)) {
      navigate(next);
    }
  }, [loading, profile, next, navigate]);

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

  const handleCityChange = (val: string) => {
    setCity(val);
  };

  const allFilled =
    fullName.trim() &&
    phone.trim() &&
    address.trim() &&
    city.trim() &&
    stateVal.trim() &&
    postalCode.trim() &&
    country.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allFilled) return;
    setSaving(true);
    setError("");
    try {
      await updateProfile({
        full_name: fullName.trim(),
        phone_number: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateVal.trim(),
        postal_code: postalCode.trim(),
        country: country.trim(),
      });
      await refreshProfile();
      navigate(next);
    } catch (err: any) {
      setError(err.message ?? "Could not save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  const countryOptions = COUNTRIES.map((c) => ({ value: c, label: c }));

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <User className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Complete your profile</h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            We need a few details before you can continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card border border-card-border rounded-2xl p-6 space-y-4">
          <Field
            label="Full Name"
            icon={User}
            value={fullName}
            onChange={setFullName}
            placeholder="Your full name"
          />
          <Field
            label="Phone Number"
            icon={Phone}
            value={phone}
            onChange={setPhone}
            placeholder="Your phone number"
            type="tel"
          />
          <div className="border-t border-border pt-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Address</p>
            <div className="space-y-3">
              <SelectField
                label="Country"
                icon={Globe}
                value={country}
                onChange={handleCountryChange}
                options={countryOptions}
                placeholder="Select a country"
              />
              <Field
                label="Street Address"
                icon={MapPin}
                value={address}
                onChange={setAddress}
              />
              <div className="grid grid-cols-2 gap-3">
                {stateOptions.length > 0 ? (
                  <SelectField
                    label="State / Province"
                    icon={Building}
                    value={stateIso}
                    onChange={handleStateChange}
                    options={stateOptions.map((s) => ({ value: s.isoCode, label: s.name }))}
                    placeholder="Select state"
                  />
                ) : (
                  <Field
                    label="State / Province"
                    icon={Building}
                    value={stateVal}
                    onChange={(v) => { setStateVal(v); setStateIso(""); }}
                  />
                )}
                {cityOptions.length > 0 ? (
                  <SelectField
                    label="City / Town"
                    icon={Building}
                    value={city}
                    onChange={handleCityChange}
                    options={cityOptions.map((c) => ({ value: c.name, label: c.name }))}
                    placeholder="Select city"
                  />
                ) : (
                  <Field
                    label="City / Town"
                    icon={Building}
                    value={city}
                    onChange={setCity}
                  />
                )}
              </div>
              <Field
                label="Postal / ZIP Code"
                icon={Hash}
                value={postalCode}
                onChange={setPostalCode}
              />
            </div>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={!allFilled || saving}
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Saving…
              </span>
            ) : (
              "Continue"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
