import { db } from "@workspace/db";
import {
  costCentersTable,
  projectsTable,
  vendorsTable,
} from "@workspace/db";

async function seed() {
  console.log("Seeding database...");

  // Cost Centers
  const existingCC = await db.select().from(costCentersTable);
  if (existingCC.length === 0) {
    await db.insert(costCentersTable).values([
      { code: "FIN-001", name: "Finance & Controlling", description: "Finance department" },
      { code: "ENG-002", name: "Engineering & IT", description: "Technology department" },
      { code: "MKT-003", name: "Marketing & Sales", description: "Marketing department" },
      { code: "OPS-004", name: "Operations", description: "Operations department" },
      { code: "HR-005", name: "Human Resources", description: "HR department" },
      { code: "MGT-006", name: "Management", description: "Executive leadership" },
    ]);
    console.log("Cost centers seeded");
  }

  const costCenters = await db.select().from(costCentersTable);
  const finCC = costCenters.find(c => c.code === "FIN-001");
  const engCC = costCenters.find(c => c.code === "ENG-002");

  // Projects
  const existingProjects = await db.select().from(projectsTable);
  if (existingProjects.length === 0) {
    await db.insert(projectsTable).values([
      { code: "BSH-HQ-2024", name: "HQ Infrastructure 2024", costCenterId: engCC?.id ?? null, active: true },
      { code: "DX-TRANSFORM", name: "Digital Transformation", costCenterId: engCC?.id ?? null, active: true },
      { code: "MENA-EXPANSION", name: "MENA Market Expansion", costCenterId: finCC?.id ?? null, active: true },
      { code: "BSH-AUDIT-Q2", name: "Compliance & Audit Q2", costCenterId: finCC?.id ?? null, active: true },
    ]);
    console.log("Projects seeded");
  }

  // Vendors (preset list)
  const existingVendors = await db.select().from(vendorsTable);
  if (existingVendors.length === 0) {
    await db.insert(vendorsTable).values([
      { name: "Marriott Hotels", defaultCategory: "Hotel", defaultTaxRate: "7", isPreset: true },
      { name: "Hilton Hotels", defaultCategory: "Hotel", defaultTaxRate: "7", isPreset: true },
      { name: "Hyatt Hotels", defaultCategory: "Hotel", defaultTaxRate: "7", isPreset: true },
      { name: "Lufthansa", defaultCategory: "Flights", defaultTaxRate: "19", isPreset: true },
      { name: "British Airways", defaultCategory: "Flights", defaultTaxRate: "19", isPreset: true },
      { name: "Air France", defaultCategory: "Flights", defaultTaxRate: "19", isPreset: true },
      { name: "Emirates", defaultCategory: "Flights", defaultTaxRate: "19", isPreset: true },
      { name: "Deutsche Bahn", defaultCategory: "Train", defaultTaxRate: "19", isPreset: true },
      { name: "Uber", defaultCategory: "Taxi / Rideshare", defaultTaxRate: "19", isPreset: true },
      { name: "Enterprise Rent-A-Car", defaultCategory: "Car Rental", defaultTaxRate: "19", isPreset: true },
      { name: "Sixt", defaultCategory: "Car Rental", defaultTaxRate: "19", isPreset: true },
      { name: "Restaurant Zur Post", defaultCategory: "Meals", defaultTaxRate: "7", isPreset: true },
      { name: "Client Dinner Venue", defaultCategory: "Entertainment", defaultTaxRate: "19", isPreset: true },
      { name: "Office Depot", defaultCategory: "Office Supplies", defaultTaxRate: "19", isPreset: true },
      { name: "Amazon Business", defaultCategory: "Office Supplies", defaultTaxRate: "19", isPreset: true },
      { name: "Telekom", defaultCategory: "Telecommunications", defaultTaxRate: "19", isPreset: true },
      { name: "WeWork", defaultCategory: "Conference / Event", defaultTaxRate: "19", isPreset: true },
    ]);
    console.log("Vendors seeded");
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
