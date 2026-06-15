import { Country, State, City } from "country-state-city";

export const COUNTRIES: string[] = Country.getAllCountries()
  .map((c) => c.name)
  .sort((a, b) => a.localeCompare(b));

const nameToIso: Record<string, string> = {};
for (const c of Country.getAllCountries()) {
  nameToIso[c.name] = c.isoCode;
}

export function countryNameToIso(name: string): string | undefined {
  return nameToIso[name];
}

export function getStatesForCountry(countryName: string) {
  const iso = countryNameToIso(countryName);
  if (!iso) return [];
  return State.getStatesOfCountry(iso);
}

export function getCitiesForState(countryName: string, stateIso: string) {
  const iso = countryNameToIso(countryName);
  if (!iso) return [];
  return City.getCitiesOfState(iso, stateIso);
}
