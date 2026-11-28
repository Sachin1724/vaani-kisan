import { z } from "zod";
import fixtures from "@/data/farmers.demo.json";
import type { DemoFarmer } from "@/types";

const status = z.enum(["PAID", "EKYC_PENDING", "LAND_PENDING", "AADHAAR_BANK_PENDING", "NOT_RELEASED"]);
const scheme = z
  .object({
    schemeId: z.enum(["national", "state"]),
    schemeName: z.string(),
    status,
    amount: z.number().int().positive().optional(),
    paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    bankLast4: z.string().regex(/^\d{4}$/).optional(),
  })
  // a PAID record must say how much and when; nothing else may carry payment details
  .refine((s) => (s.status === "PAID") === Boolean(s.amount && s.paidAt), "PAID needs amount and paidAt, others must not have them");

const farmer = z.object({
  id: z.string().startsWith("demo-"),
  displayName: z.string().startsWith("Demo "),
  demoPhone: z.string().startsWith("TEST-"), // never a real phone number
  district: z.string(),
  state: z.string(),
  preferredLanguage: z.enum(["or", "or-sambalpuri"]),
  demoOtp: z.string().regex(/^\d{4}$/),
  nationalScheme: scheme,
  stateScheme: scheme.optional(),
});

export const DEMO_FARMERS: DemoFarmer[] = z.array(farmer).parse(fixtures) as DemoFarmer[];

// The selector's "unregistered caller" option: a test number with no record behind it.
export const UNREGISTERED_PHONE = "TEST-0000";

export interface FarmerRepository {
  findByPhone(demoPhone: string): DemoFarmer | undefined;
}

export const jsonFarmerRepository: FarmerRepository = {
  findByPhone: (demoPhone) => DEMO_FARMERS.find((f) => f.demoPhone === demoPhone),
};
