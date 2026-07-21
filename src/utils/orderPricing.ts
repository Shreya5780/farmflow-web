// Order pricing: the customer pays for the produce plus the delivery charge (which
// depends on distance — see utils/delivery.ts) and a small handling charge. Kept in
// one place so the order dialog and the order lists all show the same numbers.

/** Handling / service charge as a fraction of the produce subtotal (2%). */
export const HANDLING_RATE = 0.02

export interface PriceBreakdown {
  subtotal: number
  delivery: number
  handling: number
  total: number
}

/**
 * Computes the charge breakdown for a quantity at a given unit price. Returns null
 * when there's no price to work from (a "price on request" listing). The delivery
 * amount is supplied by the caller (0 for self-pickup).
 */
export const computeOrderPrice = (
  quantity: number | undefined,
  pricePerUnit: number | undefined | null,
  deliveryCharge = 0,
): PriceBreakdown | null => {
  if (pricePerUnit == null || quantity == null || !Number.isFinite(quantity) || quantity <= 0) {
    return null
  }
  const subtotal = pricePerUnit * quantity
  const delivery = Math.max(0, deliveryCharge)
  const handling = Math.round(subtotal * HANDLING_RATE)
  return { subtotal, delivery, handling, total: subtotal + delivery + handling }
}

/** Formats an amount as an ₹ currency string. */
export const formatCurrency = (amount: number): string =>
  `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
