export interface CategoryDef {
  slug: string;
  label: string;
  icon: string;
  color: string;
  parent?: string;
}

export const ALL_CATEGORIES: CategoryDef[] = [
  { slug: "audio-equipment",        label: "Audio Equipment",         icon: "musical-notes",    color: "#6366F1", parent: "electronics" },
  { slug: "baby-kids",              label: "Baby & Kids",             icon: "smile",             color: "#F97316" },
  { slug: "bags-accessories",       label: "Bags & Accessories",      icon: "shopping-bag",      color: "#EC4899", parent: "fashion" },
  { slug: "bicycles",               label: "Bicycles",                icon: "bike",              color: "#EF4444", parent: "sports-fitness" },
  { slug: "books-education",        label: "Books & Education",       icon: "book",              color: "#84CC16" },
  { slug: "business-equipment",     label: "Business Equipment",      icon: "briefcase",         color: "#64748B" },
  { slug: "cameras-drones",         label: "Cameras & Drones",        icon: "camera",            color: "#6366F1", parent: "electronics" },
  { slug: "car-accessories",        label: "Car Accessories",         icon: "key",               color: "#3B82F6", parent: "vehicles" },
  { slug: "clothing",               label: "Clothing",                icon: "shirt",             color: "#EC4899", parent: "fashion" },
  { slug: "collectibles",           label: "Collectibles",            icon: "star",              color: "#A855F7" },
  { slug: "computers-laptops",      label: "Computers & Laptops",     icon: "laptop",            color: "#6366F1", parent: "electronics" },
  { slug: "construction-equipment", label: "Construction Equipment",  icon: "hard-hat",          color: "#92400E" },
  { slug: "electronics",            label: "Electronics",             icon: "zap",               color: "#6366F1" },
  { slug: "event-wedding",          label: "Event & Wedding",         icon: "heart",             color: "#F43F5E" },
  { slug: "fashion",                label: "Fashion",                 icon: "shirt",             color: "#EC4899" },
  { slug: "furniture",              label: "Furniture",               icon: "sofa",              color: "#8B5CF6" },
  { slug: "gaming",                 label: "Gaming",                  icon: "gamepad-2",         color: "#6366F1", parent: "electronics" },
  { slug: "gardening",              label: "Gardening",               icon: "leaf",              color: "#16A34A" },
  { slug: "health-beauty",          label: "Health & Beauty",         icon: "heart",             color: "#14B8A6" },
  { slug: "home-appliances",        label: "Home Appliances",         icon: "tv",                color: "#8B5CF6", parent: "home-living" },
  { slug: "home-living",            label: "Home & Living",           icon: "home",              color: "#8B5CF6" },
  { slug: "industrial-equipment",   label: "Industrial Equipment",    icon: "settings",          color: "#78716C" },
  { slug: "kitchen-equipment",      label: "Kitchen Equipment",       icon: "utensils",          color: "#8B5CF6", parent: "home-living" },
  { slug: "luxury-items",           label: "Luxury Items",            icon: "gem",               color: "#D97706" },
  { slug: "medical-equipment",      label: "Medical Equipment",       icon: "stethoscope",       color: "#14B8A6", parent: "health-beauty" },
  { slug: "motorcycle-accessories", label: "Motorcycle Accessories",  icon: "gauge",             color: "#3B82F6", parent: "vehicles" },
  { slug: "musical-instruments",    label: "Musical Instruments",     icon: "music",             color: "#A855F7" },
  { slug: "office-equipment",       label: "Office Equipment",        icon: "monitor",           color: "#64748B" },
  { slug: "others",                 label: "Others",                  icon: "box",               color: "#94A3B8" },
  { slug: "outdoor-camping",        label: "Outdoor & Camping",       icon: "compass",           color: "#10B981" },
  { slug: "party-supplies",         label: "Party Supplies",          icon: "party-popper",      color: "#F97316" },
  { slug: "pet-supplies",           label: "Pet Supplies",            icon: "paw-print",         color: "#F59E0B" },
  { slug: "phones-tablets",         label: "Phones & Tablets",        icon: "smartphone",        color: "#6366F1", parent: "electronics" },
  { slug: "photography-equipment",  label: "Photography Equipment",   icon: "aperture",          color: "#0EA5E9" },
  { slug: "services",               label: "Services",                icon: "users",             color: "#64748B" },
  { slug: "shoes",                  label: "Shoes",                   icon: "footprints",        color: "#EC4899", parent: "fashion" },
  { slug: "sports-fitness",         label: "Sports & Fitness",        icon: "dumbbell",          color: "#EF4444" },
  { slug: "storage-moving",         label: "Storage & Moving",        icon: "archive",           color: "#64748B" },
  { slug: "tools-equipment",        label: "Tools & Equipment",       icon: "hammer",            color: "#F59E0B" },
  { slug: "toys-games",             label: "Toys & Games",            icon: "gamepad-2",         color: "#F97316", parent: "baby-kids" },
  { slug: "travel-luggage",         label: "Travel & Luggage",        icon: "plane",             color: "#0EA5E9" },
  { slug: "vehicles",               label: "Vehicles",                icon: "car",               color: "#3B82F6" },
];

export const CATEGORY_MAP = new Map<string, CategoryDef>(
  ALL_CATEGORIES.map((c) => [c.slug, c])
);

export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  tools:       "tools-equipment",
  outdoors:    "outdoor-camping",
  sports:      "sports-fitness",
  other:       "others",
  clothing:    "clothing",
  furniture:   "furniture",
  electronics: "electronics",
  vehicles:    "vehicles",
};

export function normalizeCategorySlug(slug: string): string {
  if (CATEGORY_MAP.has(slug)) return slug;
  return LEGACY_CATEGORY_MAP[slug] ?? "others";
}

export function getCategoryDef(slug: string): CategoryDef {
  const normalized = normalizeCategorySlug(slug);
  return CATEGORY_MAP.get(normalized) ?? CATEGORY_MAP.get("others")!;
}

export function getCategoryIcon(slug: string): string {
  return getCategoryDef(slug).icon;
}

export function getCategoryLabel(slug: string): string {
  return getCategoryDef(slug).label;
}

export function getCategoryColor(slug: string): string {
  return getCategoryDef(slug).color;
}

export const EXPLORE_CATEGORIES: CategoryDef[] = ALL_CATEGORIES.filter(
  (c) => !c.parent
).sort((a, b) => a.label.localeCompare(b.label));
