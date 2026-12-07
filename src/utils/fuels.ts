import type { FuelCategory, FuelType } from '../types/models';

export const GASOLINE_FUELS: FuelType[] = [
  'Pertalite (RON 90)',
  'Pertamax (RON 92)',
  'Pertamax Green (RON 95)',
  'Pertamax Turbo (RON 98)',
];

export const DIESEL_FUELS: FuelType[] = [
  'Solar (CN 48)',
  'Dexlite (CN 51)',
  'Pertamina Dex (CN 53)',
];

export const POPULAR_CUSTOM_GASOLINE_FUELS: FuelType[] = [
  'Shell Super (RON 92)',
  'Shell V-Power (RON 95)',
  'Shell V-Power Nitro+ (RON 98)',
  'BP 92',
  'BP Ultimate (RON 95)',
  'Vivo Revvo 90',
  'Vivo Revvo 92',
  'Vivo Revvo 95',
];

export const POPULAR_CUSTOM_DIESEL_FUELS: FuelType[] = [
  'Shell V-Power Diesel (CN 51)',
  'BP Ultimate Diesel',
];

export function getFuelPresetsForCategory(category: FuelCategory): FuelType[] {
  return category === 'diesel' ? DIESEL_FUELS : GASOLINE_FUELS;
}

export function getCustomFuelSuggestions(category: FuelCategory): FuelType[] {
  return category === 'diesel' ? POPULAR_CUSTOM_DIESEL_FUELS : POPULAR_CUSTOM_GASOLINE_FUELS;
}

export function inferFuelCategory(
  fuelCategory?: FuelCategory,
  defaultFuelType?: string
): FuelCategory {
  if (fuelCategory === 'diesel' || fuelCategory === 'gasoline') return fuelCategory;
  const f = (defaultFuelType ?? '').toLowerCase();
  if (f.includes('solar') || f.includes('dex') || f.includes('diesel') || f.includes('cn ')) {
    return 'diesel';
  }
  return 'gasoline';
}
