import type { DemoFarmer } from "@/types";

// Simulated OTP (docs/PRIVACY_AND_RISKS.md §2): compared with the synthetic record, never sent by
// SMS, never logged. Two wrong confirmations end verification.
export const MAX_OTP_ATTEMPTS = 2;

export type OtpCheck = { verified: true } | { verified: false; attemptsLeft: number };

export function checkOtp(farmer: DemoFarmer, digits: string, attemptsUsed: number): OtpCheck {
  if (digits === farmer.demoOtp) return { verified: true };
  return { verified: false, attemptsLeft: Math.max(0, MAX_OTP_ATTEMPTS - (attemptsUsed + 1)) };
}
