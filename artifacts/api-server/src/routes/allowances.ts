import { Router } from "express";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

// Current statutory rates (Germany 2024)
const RATES = {
  mileage: {
    car: 0.30,       // €0.30/km
    motorcycle: 0.20,
    bicycle: 0.05,
  },
  perDiem: {
    domestic: {
      fullDay: 28,    // €28 for 24h absence
      partialDay: 14, // €14 for 8-24h absence
      accommodation: 20,
    },
    international: {
      // Sample rates for common destinations (€/day)
      "United States": 65,
      "United Kingdom": 60,
      "France": 45,
      "Switzerland": 58,
      "Netherlands": 45,
      "Belgium": 42,
      "Austria": 40,
      "Spain": 38,
      "Italy": 42,
      "Poland": 30,
      "Default": 35,
    },
  },
  effectiveDate: "2024-01-01",
};

// GET /api/allowances/rates
router.get("/rates", (_req, res) => {
  res.json(RATES);
});

// POST /api/allowances/per-diem/calculate
router.post("/per-diem/calculate", (req, res) => {
  const { startDate, endDate, destination, breakfastDays = 0, lunchDays = 0, dinnerDays = 0 } = req.body;

  if (!startDate || !endDate || !destination) {
    return res.status(400).json({ error: "startDate, endDate, and destination are required" });
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const totalMs = end.getTime() - start.getTime();
  const totalHours = totalMs / (1000 * 60 * 60);
  const totalDays = Math.ceil(totalHours / 24);

  const isDomestic = destination.toLowerCase().includes("germany") ||
    destination.toLowerCase().includes("deutschland") ||
    destination.toLowerCase() === "domestic";

  let dailyRate: number;
  if (isDomestic) {
    dailyRate = totalHours >= 24 ? RATES.perDiem.domestic.fullDay : RATES.perDiem.domestic.partialDay;
  } else {
    const countryRate = Object.entries(RATES.perDiem.international).find(
      ([country]) => destination.toLowerCase().includes(country.toLowerCase())
    );
    dailyRate = countryRate ? countryRate[1] : RATES.perDiem.international["Default"];
  }

  const baseAmount = dailyRate * Math.max(totalDays, 1);

  // Meal deductions (20% breakfast, 40% lunch, 40% dinner)
  const deductions =
    (breakfastDays * 0.20 * dailyRate) +
    (lunchDays * 0.40 * dailyRate) +
    (dinnerDays * 0.40 * dailyRate);

  const netAmount = Math.max(0, baseAmount - deductions);

  // Build daily breakdown
  const breakdown = [];
  for (let i = 0; i < Math.max(totalDays, 1); i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const deduction =
      (i < breakfastDays ? 0.20 * dailyRate : 0) +
      (i < lunchDays ? 0.40 * dailyRate : 0) +
      (i < dinnerDays ? 0.40 * dailyRate : 0);
    breakdown.push({
      date: date.toISOString().split("T")[0],
      amount: dailyRate,
      deduction,
    });
  }

  return res.json({
    totalDays: Math.max(totalDays, 1),
    totalHours,
    baseAmount,
    deductions,
    netAmount,
    currency: "EUR",
    rateApplied: dailyRate,
    breakdown,
  });
});

// POST /api/allowances/mileage/calculate
router.post("/mileage/calculate", (req, res) => {
  const { distance, vehicleType, isCompanyCar } = req.body;

  if (distance == null || !vehicleType) {
    return res.status(400).json({ error: "distance and vehicleType are required" });
  }

  if (isCompanyCar) {
    return res.json({
      distance,
      ratePerKm: 0,
      amount: 0,
      currency: "EUR",
    });
  }

  const ratePerKm = RATES.mileage[vehicleType as keyof typeof RATES.mileage] ?? RATES.mileage.car;
  const amount = parseFloat(distance) * ratePerKm;

  return res.json({
    distance: parseFloat(distance),
    ratePerKm,
    amount,
    currency: "EUR",
  });
});

export default router;
