export type OsmFilter = {
  key: string;
  value: string;
  label: string;
};

const INTENT_RULES: Array<{ terms: string[]; filter: OsmFilter }> = [
  {
    terms: ["pharmacy", "pharmacies", "chemist", "medical store", "medicine", "drugstore"],
    filter: { key: "amenity", value: "pharmacy", label: "Pharmacies" },
  },
  {
    terms: ["hospital", "emergency", "clinic", "doctor", "medical", "healthcare"],
    filter: { key: "amenity", value: "hospital|clinic|doctors", label: "Hospitals & Clinics" },
  },
  {
    terms: ["dentist", "dental"],
    filter: { key: "amenity", value: "dentist", label: "Dentists" },
  },
  {
    terms: ["cafe", "coffee", "tea", "espresso", "bakery"],
    filter: { key: "amenity", value: "cafe", label: "Cafes & Bakeries" },
  },
  {
    terms: ["restaurant", "food", "eat", "dinner", "lunch", "breakfast", "biryani", "pizza"],
    filter: { key: "amenity", value: "restaurant|fast_food", label: "Restaurants" },
  },
  {
    terms: ["atm", "cash"],
    filter: { key: "amenity", value: "atm", label: "ATMs" },
  },
  {
    terms: ["bank", "finance"],
    filter: { key: "amenity", value: "bank", label: "Banks" },
  },
  {
    terms: ["gym", "fitness", "workout"],
    filter: { key: "leisure", value: "fitness_centre", label: "Gyms & Fitness" },
  },
  {
    terms: ["grocery", "groceries", "supermarket", "mart", "store", "provisions"],
    filter: { key: "shop", value: "supermarket|convenience", label: "Groceries & Marts" },
  },
  {
    terms: ["salon", "barber", "haircut", "spa", "beauty"],
    filter: { key: "shop", value: "hairdresser|beauty", label: "Salons & Grooming" },
  },
  {
    terms: ["fuel", "petrol", "gas station", "diesel", "ev charging", "charging"],
    filter: { key: "amenity", value: "fuel|charging_station", label: "Fuel & EV Charging" },
  },
  {
    terms: ["mechanic", "repair", "car wash", "garage", "puncture"],
    filter: { key: "shop", value: "car_repair|motorcycle_repair", label: "Auto Repair" },
  },
  {
    terms: ["hotel", "stay", "lodge", "hostel"],
    filter: { key: "tourism", value: "hotel|guest_house|hostel", label: "Stays & Hotels" },
  },
  {
    terms: ["park", "garden"],
    filter: { key: "leisure", value: "park", label: "Parks" },
  },
  {
    terms: ["school", "college", "university", "library"],
    filter: { key: "amenity", value: "school|college|university|library", label: "Education & Libraries" },
  },
  {
    terms: ["book", "stationery"],
    filter: { key: "shop", value: "books|stationery", label: "Books & Stationery" },
  },
  {
    terms: ["electronics", "mobile", "laptop", "computer"],
    filter: { key: "shop", value: "electronics|mobile_phone|computer", label: "Electronics & Tech" },
  },
];

export function parseNearbyIntent(rawQuery: string): {
  filter: OsmFilter | null;
  cleanKeyword: string;
} {
  const lowered = rawQuery
    .toLowerCase()
    .replace(/\b(near me|nearby|around me|closest|nearest|find|show|best|open now|open|places?|services?|in|at)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const rule of INTENT_RULES) {
    if (rule.terms.some((t) => lowered.includes(t) || rawQuery.toLowerCase().includes(t))) {
      return { filter: rule.filter, cleanKeyword: lowered || rule.filter.label };
    }
  }

  return { filter: null, cleanKeyword: lowered || rawQuery.trim() };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
