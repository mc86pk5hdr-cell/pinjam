export interface CategoryDef {
  slug: string;
  label: string;
  icon: string;
  color: string;
  parent?: string;
}

export const ALL_CATEGORIES: CategoryDef[] = [
  { slug: "audio-equipment",        label: "Audio Equipment",         icon: "musical-notes-outline",    color: "#6366F1", parent: "electronics" },
  { slug: "baby-kids",              label: "Baby & Kids",             icon: "happy-outline",             color: "#F97316" },
  { slug: "bags-accessories",       label: "Bags & Accessories",      icon: "bag-outline",               color: "#EC4899", parent: "fashion" },
  { slug: "bicycles",               label: "Bicycles",                icon: "bicycle",                   color: "#EF4444", parent: "sports-fitness" },
  { slug: "books-education",        label: "Books & Education",       icon: "book-outline",              color: "#84CC16" },
  { slug: "business-equipment",     label: "Business Equipment",      icon: "briefcase-outline",         color: "#64748B" },
  { slug: "cameras-drones",         label: "Cameras & Drones",        icon: "camera-outline",            color: "#6366F1", parent: "electronics" },
  { slug: "car-accessories",        label: "Car Accessories",         icon: "key-outline",               color: "#3B82F6", parent: "vehicles" },
  { slug: "clothing",               label: "Clothing",                icon: "shirt-outline",             color: "#EC4899", parent: "fashion" },
  { slug: "collectibles",           label: "Collectibles",            icon: "star-outline",              color: "#A855F7" },
  { slug: "computers-laptops",      label: "Computers & Laptops",     icon: "laptop-outline",            color: "#6366F1", parent: "electronics" },
  { slug: "construction-equipment", label: "Construction Equipment",  icon: "construct-outline",         color: "#92400E" },
  { slug: "electronics",            label: "Electronics",             icon: "flash-outline",             color: "#6366F1" },
  { slug: "event-wedding",          label: "Event & Wedding",         icon: "ribbon-outline",            color: "#F43F5E" },
  { slug: "fashion",                label: "Fashion",                 icon: "shirt-outline",             color: "#EC4899" },
  { slug: "furniture",              label: "Furniture",               icon: "bed-outline",               color: "#8B5CF6" },
  { slug: "gaming",                 label: "Gaming",                  icon: "game-controller-outline",   color: "#6366F1", parent: "electronics" },
  { slug: "gardening",              label: "Gardening",               icon: "leaf-outline",              color: "#16A34A" },
  { slug: "health-beauty",          label: "Health & Beauty",         icon: "heart-outline",             color: "#14B8A6" },
  { slug: "home-appliances",        label: "Home Appliances",         icon: "tv-outline",                color: "#8B5CF6", parent: "home-living" },
  { slug: "home-living",            label: "Home & Living",           icon: "home-outline",              color: "#8B5CF6" },
  { slug: "industrial-equipment",   label: "Industrial Equipment",    icon: "settings-outline",          color: "#78716C" },
  { slug: "kitchen-equipment",      label: "Kitchen Equipment",       icon: "restaurant-outline",        color: "#8B5CF6", parent: "home-living" },
  { slug: "luxury-items",           label: "Luxury Items",            icon: "diamond-outline",           color: "#D97706" },
  { slug: "medical-equipment",      label: "Medical Equipment",       icon: "medkit-outline",            color: "#14B8A6", parent: "health-beauty" },
  { slug: "motorcycle-accessories", label: "Motorcycle Accessories",  icon: "speedometer-outline",       color: "#3B82F6", parent: "vehicles" },
  { slug: "musical-instruments",    label: "Musical Instruments",     icon: "musical-note-outline",      color: "#A855F7" },
  { slug: "office-equipment",       label: "Office Equipment",        icon: "desktop-outline",           color: "#64748B" },
  { slug: "others",                 label: "Others",                  icon: "cube-outline",              color: "#94A3B8" },
  { slug: "outdoor-camping",        label: "Outdoor & Camping",       icon: "compass-outline",           color: "#10B981" },
  { slug: "party-supplies",         label: "Party Supplies",          icon: "color-wand-outline",        color: "#F97316" },
  { slug: "pet-supplies",           label: "Pet Supplies",            icon: "paw-outline",               color: "#F59E0B" },
  { slug: "phones-tablets",         label: "Phones & Tablets",        icon: "phone-portrait-outline",    color: "#6366F1", parent: "electronics" },
  { slug: "photography-equipment",  label: "Photography Equipment",   icon: "aperture-outline",          color: "#0EA5E9" },
  { slug: "services",               label: "Services",                icon: "people-outline",            color: "#64748B" },
  { slug: "shoes",                  label: "Shoes",                   icon: "footsteps-outline",         color: "#EC4899", parent: "fashion" },
  { slug: "sports-fitness",         label: "Sports & Fitness",        icon: "barbell-outline",           color: "#EF4444" },
  { slug: "storage-moving",         label: "Storage & Moving",        icon: "archive-outline",           color: "#64748B" },
  { slug: "tools-equipment",        label: "Tools & Equipment",       icon: "hammer-outline",            color: "#F59E0B" },
  { slug: "toys-games",             label: "Toys & Games",            icon: "game-controller-outline",   color: "#F97316", parent: "baby-kids" },
  { slug: "travel-luggage",         label: "Travel & Luggage",        icon: "airplane-outline",          color: "#0EA5E9" },
  { slug: "vehicles",               label: "Vehicles",                icon: "car-outline",               color: "#3B82F6" },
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
