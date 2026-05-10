export type RentalPricingType = "daily" | "weekly" | "monthly";

export interface PricingTypeDef {
  value: RentalPricingType;
  label: string;
  unit: string;
  unitPlural: string;
  unitShort: string;
}

export const PRICING_TYPES: PricingTypeDef[] = [
  { value: "daily",   label: "Daily",   unit: "day",   unitPlural: "days",   unitShort: "day" },
  { value: "weekly",  label: "Weekly",  unit: "week",  unitPlural: "weeks",  unitShort: "wk"  },
  { value: "monthly", label: "Monthly", unit: "month", unitPlural: "months", unitShort: "mo"  },
];

export const DURATION_OPTIONS: Record<RentalPricingType, number[]> = {
  daily:   [1, 2, 3, 5, 7, 14],
  weekly:  [1, 2, 4],
  monthly: [1, 2, 3, 6],
};

export function getPricingDef(type: RentalPricingType): PricingTypeDef {
  return PRICING_TYPES.find((p) => p.value === type) ?? PRICING_TYPES[1];
}

export function getPricingLabel(type: RentalPricingType): string {
  return getPricingDef(type).label;
}

export function getPricingUnitShort(type: RentalPricingType): string {
  return getPricingDef(type).unitShort;
}

export function migrateToSupportedPricingType(type: string): RentalPricingType {
  if (type === "hourly") return "daily";
  if (type === "daily" || type === "weekly" || type === "monthly") return type;
  return "daily";
}

export function formatListingPrice(
  rentalPrice: number,
  rentalPricingType: RentalPricingType
): string {
  return `$${rentalPrice}/${getPricingUnitShort(rentalPricingType)}`;
}

export function formatDurationLabel(
  quantity: number,
  type: RentalPricingType
): string {
  const def = getPricingDef(type);
  const word = quantity === 1 ? def.unit : def.unitPlural;
  return `${quantity} ${word}`;
}

export function formatTotalLabel(
  quantity: number,
  type: RentalPricingType
): string {
  const def = getPricingDef(type);
  const word = quantity === 1 ? def.unit : def.unitPlural;
  return `Total for ${quantity} ${word}`;
}

export function computeEquivalentDays(
  quantity: number,
  type: RentalPricingType
): number {
  switch (type) {
    case "hourly":  return Math.max(1, Math.ceil(quantity / 24));
    case "daily":   return quantity;
    case "weekly":  return quantity * 7;
    case "monthly": return quantity * 30;
  }
}
