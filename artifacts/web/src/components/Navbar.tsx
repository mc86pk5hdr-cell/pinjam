import { Link, useLocation } from "wouter";
import { Search, Heart, Package, MessageCircle, User, Plus, X, Compass, ShieldCheck, Menu } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { NotificationBell } from "@/components/NotificationBell";
import { isProfileComplete, missingProfileFields } from "@/lib/profileUtils";

interface NavbarProps {
  onSearch?: (q: string) => void;
  searchValue?: string;
}

export function Navbar({ onSearch, searchValue = "" }: NavbarProps) {
  const [location, navigate] = useLocation();
  const { user, profile, isAdmin, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchValue);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  useEffect(() => {
    setLocalSearch(searchValue);
  }, [searchValue]);

  useEffect(() => {
    setNavMenuOpen(false);
  }, [location]);

  const goToAddListing = () => {
    if (!user) { navigate("/auth/login"); return; }
    if (!isProfileComplete(profile)) {
      setMissingFields(missingProfileFields(profile));
      setShowProfileModal(true);
      return;
    }
    navigate("/add-listing");
  };

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (location !== "/") navigate("/");
    onSearch?.(localSearch);
  };

  const initials = (profile?.full_name ?? user?.email ?? "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const navLink = (to: string, icon: React.ReactNode, label: string) => {
    const active = location === to;
    return (
      <Link href={to}>
        <button
          className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors text-xs font-medium ${
            active
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          }`}
        >
          {icon}
          <span>{label}</span>
        </button>
      </Link>
    );
  };

  const mobileNavLink = (to: string, icon: React.ReactNode, label: string) => {
    const active = location === to;
    return (
      <Link href={to}>
        <button
          onClick={() => setNavMenuOpen(false)}
          className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
            active
              ? "text-primary bg-primary/10"
              : "text-foreground hover:bg-muted"
          }`}
        >
          {icon}
          <span>{label}</span>
        </button>
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-50 bg-card border-b border-border shadow-xs">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
        {/* Logo */}
        <Link href="/">
          <span className="text-xl font-bold text-primary tracking-tight cursor-pointer select-none">
            Pinjam
          </span>
        </Link>

        {/* Search */}
        <form onSubmit={handleSearch} className="flex-1 max-w-lg">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search listings..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-border bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => { setLocalSearch(""); onSearch?.(""); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-1">
          {navLink("/", <Compass className="w-4 h-4" />, "Explore")}
          {navLink("/saved", <Heart className="w-4 h-4" />, "Saved")}
          {navLink("/rentals", <Package className="w-4 h-4" />, "Rentals")}
          {navLink("/messages", <MessageCircle className="w-4 h-4" />, "Messages")}
        </nav>

        {/* Add listing */}
        <Button
          size="sm"
          className="hidden md:flex gap-1.5"
          onClick={goToAddListing}
        >
          <Plus className="w-4 h-4" />
          List Item
        </Button>

        {/* Notifications */}
        {user && <NotificationBell />}

        {/* Auth */}
        {user ? (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="w-9 h-9 rounded-full bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center hover:opacity-90 transition"
            >
              {profile?.profile_photo ? (
                <img src={profile.profile_photo} alt="" className="w-9 h-9 rounded-full object-cover" />
              ) : (
                initials
              )}
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-xl shadow-lg py-1 z-50">
                <div className="px-3 py-2 border-b border-border">
                  <p className="text-sm font-medium truncate">{profile?.full_name ?? user.email}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
                <Link href="/profile">
                  <button onClick={() => setMenuOpen(false)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition">
                    My Profile
                  </button>
                </Link>
                {isAdmin && (
                  <Link href="/admin/listings">
                    <button onClick={() => setMenuOpen(false)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition flex items-center gap-2 text-primary">
                      <ShieldCheck className="w-4 h-4" />
                      Review Listings
                    </button>
                  </Link>
                )}
                <button
                  onClick={() => { setMenuOpen(false); goToAddListing(); }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition"
                >
                  List an Item
                </button>
                <hr className="my-1 border-border" />
                <button
                  onClick={() => { signOut(); setMenuOpen(false); }}
                  className="w-full text-left px-3 py-2 text-sm text-destructive hover:bg-muted transition"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link href="/auth/login">
            <Button size="sm" variant="outline" className="gap-1.5">
              <User className="w-4 h-4" />
              Sign In
            </Button>
          </Link>
        )}

        {/* Mobile menu toggle */}
        <button
          onClick={() => setNavMenuOpen((o) => !o)}
          className="md:hidden flex items-center justify-center w-9 h-9 rounded-lg text-foreground hover:bg-muted transition"
          aria-label="Toggle navigation menu"
          aria-expanded={navMenuOpen}
          aria-controls="mobile-nav-menu"
        >
          {navMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile nav menu */}
      {navMenuOpen && (
        <nav id="mobile-nav-menu" className="md:hidden border-t border-border bg-card">
          {mobileNavLink("/", <Compass className="w-5 h-5" />, "Explore")}
          {mobileNavLink("/saved", <Heart className="w-5 h-5" />, "Saved")}
          {mobileNavLink("/rentals", <Package className="w-5 h-5" />, "Rentals")}
          {mobileNavLink("/messages", <MessageCircle className="w-5 h-5" />, "Messages")}
          <button
            onClick={() => { setNavMenuOpen(false); goToAddListing(); }}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-foreground hover:bg-muted transition border-t border-border"
          >
            <Plus className="w-5 h-5" />
            <span>List an Item</span>
          </button>
        </nav>
      )}
      <CompleteProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        missing={missingFields}
      />
    </header>
  );
}
