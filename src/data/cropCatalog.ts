// Curated catalog of common crops with typical varieties and approximate
// days from sowing to harvest. Used to power the crop autocomplete and to
// suggest a sensible harvest date. Values are typical ranges, not exact —
// users can always override. Free-text entries outside this list are allowed.

export interface CropCatalogEntry {
  /** Canonical crop name (kept in English to match i18n keys under cropName.*). */
  name: string
  /** Common varieties to suggest once this crop is picked. */
  varieties: string[]
  /** Approximate days from sowing to harvest, for the harvest-date suggestion. */
  daysToHarvest: number
}

export const CROP_CATALOG: CropCatalogEntry[] = [
  { name: 'Wheat', varieties: ['HD-2967', 'PBW-343', 'Lok-1', 'GW-322'], daysToHarvest: 140 },
  { name: 'Rice', varieties: ['Basmati-370', 'IR-64', 'Swarna', 'MTU-1010'], daysToHarvest: 120 },
  { name: 'Tomato', varieties: ['Pusa Ruby', 'Arka Rakshak', 'Roma', 'Hybrid-Abhinav'], daysToHarvest: 90 },
  { name: 'Mustard', varieties: ['Pusa Bold', 'Varuna', 'RH-30'], daysToHarvest: 110 },
  { name: 'Maize', varieties: ['Ganga-5', 'Pioneer-30', 'DHM-117'], daysToHarvest: 100 },
  { name: 'Onion', varieties: ['Nashik Red', 'Pusa Red', 'Agrifound Light Red'], daysToHarvest: 130 },
  { name: 'Potato', varieties: ['Kufri Jyoti', 'Kufri Bahar', 'Kufri Pukhraj'], daysToHarvest: 100 },
  { name: 'Cotton', varieties: ['Bt Cotton', 'Suraj', 'MCU-5'], daysToHarvest: 170 },
  { name: 'Sugarcane', varieties: ['Co-0238', 'Co-86032', 'CoJ-64'], daysToHarvest: 330 },
  { name: 'Soybean', varieties: ['JS-335', 'JS-9560', 'NRC-37'], daysToHarvest: 100 },
  { name: 'Chickpea', varieties: ['JG-11', 'Vijay', 'Pusa-256'], daysToHarvest: 110 },
  { name: 'Groundnut', varieties: ['GG-20', 'TAG-24', 'JL-24'], daysToHarvest: 120 },
  { name: 'Sunflower', varieties: ['Morden', 'KBSH-1', 'DRSH-1'], daysToHarvest: 95 },
  { name: 'Bajra', varieties: ['HHB-67', 'Pusa-23', 'GHB-538'], daysToHarvest: 80 },
  { name: 'Sorghum', varieties: ['CSH-16', 'CSV-15', 'M-35-1'], daysToHarvest: 110 },
]

const byLowerName = new Map(CROP_CATALOG.map((c) => [c.name.toLowerCase(), c]))

/** Find a catalog entry by crop name (case-insensitive). */
export const findCrop = (name: string): CropCatalogEntry | undefined =>
  byLowerName.get(name.trim().toLowerCase())

/** All crop names, for the name autocomplete. */
export const CROP_NAMES: string[] = CROP_CATALOG.map((c) => c.name)
