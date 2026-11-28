import type { DemoFarmer, MessageId, PaymentResult, PaymentStatus, SchemePayment, Utterance } from "@/types";

// ADR-001: every status maps to exactly one fixed, reviewed message. Nothing is generated.
export const STATUS_MESSAGE: Record<PaymentStatus, MessageId> = {
  PAID: "M04",
  EKYC_PENDING: "M05",
  LAND_PENDING: "M06",
  AADHAAR_BANK_PENDING: "M07",
  NOT_RELEASED: "M08",
};
export const BENEFICIARY_NOT_FOUND: MessageId = "M09";

export interface PaymentLookup {
  // Throws when the (demo) data service is unavailable; callers must not guess a result.
  lookup(farmer: DemoFarmer): { national: PaymentResult; state?: PaymentResult };
}

export class PaymentDataUnavailable extends Error {
  constructor() {
    super("Payment data unavailable");
  }
}

export function resolve(scheme: SchemePayment): PaymentResult {
  return { scheme, messageId: STATUS_MESSAGE[scheme.status] };
}

export function createPaymentLookup(options: { unavailable?: () => boolean } = {}): PaymentLookup {
  return {
    lookup(farmer) {
      if (options.unavailable?.()) throw new PaymentDataUnavailable();
      return {
        national: resolve(farmer.nationalScheme),
        state: farmer.stateScheme ? resolve(farmer.stateScheme) : undefined,
      };
    },
  };
}

// What Vaani says for one result. Amount, date and bank appear only when the record has them.
export function resultUtterance(result: PaymentResult): Utterance {
  const { scheme, messageId } = result;
  const params: Record<string, string> = { schemeId: scheme.schemeId };
  if (scheme.status === "PAID") {
    params.amount = String(scheme.amount);
    params.date = String(scheme.paidAt);
    if (scheme.bankLast4) params.bank = scheme.bankLast4;
  }
  return { messageId, params };
}
