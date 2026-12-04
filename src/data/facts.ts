/**
 * Exact source facts from the Group 29 SmartWaste Hybrid proposal (BRIEF.md section 2).
 * All numbers here come directly from the proposal; illustrative simulation data lives in illustrative.ts / points.ts.
 */

export const KEMANTREN_LIST = [
  'Danurejan',
  'Gedongtengen',
  'Gondokusuman',
  'Gondomanan',
  'Jetis',
  'Kotagede',
  'Kraton',
  'Mantrijeron',
  'Mergangsan',
  'Ngampilan',
  'Pakualaman',
  'Tegalrejo',
  'Umbulharjo',
  'Wirobrajan',
] as const;

export type KemantrenName = (typeof KEMANTREN_LIST)[number];

export const CITY_FACTS = {
  cityName: 'Kota Yogyakarta',
  kemantrenCount: 14, // Proposal section 2: 14 kemantren
  population2025: 415_779, // Proposal section 2: Population 2025
  areaKm2: 32.5, // Proposal section 2: Area 32.50 km2
  densityPerKm2: 12_793, // Proposal section 2: Density 12,793 jiwa/km2
  densestKemantren: {
    name: 'Ngampilan' as KemantrenName,
    densityPerKm2: 21_237, // Proposal section 2: Ngampilan 21,237 jiwa/km2
  },
  rthCurrentPct: 23.35, // Proposal section 2: Green open space (RTH) 23.35%
  rthStandardPct: 30, // Proposal section 2: RTH standard 30%
} as const;

export const WASTE_FACTS = {
  generationTonPerDay: 301, // SIPSN 2025 via proposal: 301 ton/hari
  householdSharePct: 63.75, // Proposal: household 63.75%
  commerceSharePct: 18.33, // Proposal: commerce 18.33%
  managedPct: 86, // Proposal: 86% recorded as managed
  processingDeficitTonPerDay: { min: 100, max: 150 }, // Proposal: ~100-150 ton/hari deficit
  tps3rProcessingTonPerDay: { min: 150, max: 200 }, // Proposal: current TPS3R 150-200 ton/hari
  depoStockpileRefTon: 1_875, // Proposal: depo stockpile reference 1,875 ton
  itfBawuran: {
    runningTonPerDay: 10, // Proposal: only 10 of 50 ton/hari running
    capacityTonPerDay: 50, // Proposal: 50 ton/hari capacity
    bantulSendTonPerDay: 60, // Proposal: Bantul sends 60 ton/hari
  },
} as const;

export const SOLUTION_FACTS = {
  name: 'SmartWaste Hybrid',
  alternativeCode: 'B',
  initialSensorPoints: {
    depoUtama: 1, // Proposal: 1 depo utama
    tps3r: 3, // Proposal: 3 TPS3R
    total: 4, // Proposal: 4 critical points
  },
  lorawanGateways: { min: 1, max: 2 }, // Proposal: 1-2 LoRaWAN gateways
  referenceSensors: {
    em310Udl: {
      model: 'Milesight EM310-UDL',
      rangeCmMin: 3, // Proposal: 3-450 cm
      rangeCmMax: 450,
      ingressProtection: 'IP67',
    },
    df703: {
      model: 'Dingtek DF703',
      ingressProtection: 'IP68',
      batteryYearsMin: 8, // Proposal: > 8 years at 4 h interval
      intervalHours: 4,
    },
  },
} as const;

export const DESIGN_TARGETS = {
  uptimePctMin: 99, // Proposal: >= 99% during 05.00-18.00 WIB
  uptimeWindowWib: { start: '05:00', end: '18:00' },
  sensorLatencyMinutesMax: 15, // Proposal: <= 15 minutes
  earlyWarningPct: 85, // Proposal: >= 85%
  monitoringPointsInitial: 4, // Proposal: 4 -> 14 kemantren
  monitoringPointsTarget: 14,
  roadmapMonths: {
    total: 13, // Proposal: 13-month plan
    dev: 4, // 4 months dev
    implementation: 6, // 6 months implementation
    evaluation: 3, // 3 months evaluation
  },
} as const;

export const PSEL_SUPPLY_TARGETS_TON_PER_DAY = {
  // Flagged in proposal as "to be verified with latest official documents"
  kota: 300, // Proposal: Kota 300 ton/hari
  bantul: 250, // Proposal: Bantul 250 ton/hari
  sleman: 450, // Proposal: Sleman 450 ton/hari
} as const;

export const PRIVACY_LAW = {
  label: 'UU No. 27 Tahun 2022 (PDP)',
  lawNumber: 27, // Proposal: UU No. 27 Tahun 2022
  lawYear: 2022,
} as const;

export const WDM_FACTS = {
  ahpConsistencyRatio: 0.015, // Proposal: CR 0.015 (< 0.1)
  ahpConsistencyLimit: 0.1,
} as const;
