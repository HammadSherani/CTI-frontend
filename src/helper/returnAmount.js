// Money of a refurbished return, worked out the way the server does it on approval.
const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function returnAmounts(ret) {
  const items = ret?.items || [];
  const sum = (of) => round(items.reduce((total, item) => total + (of(item) || 0), 0));
  const value = sum((i) => (i.price || 0) * (i.quantity || 1));
  // what a seller gets taken back: their earnings less the courier fee already taken from them
  const sellerCut = sum((i) => Math.max(0, (i.sellerEarnings || 0) - (i.shippingDeduction || 0)));
  const expected = round(sellerCut + sum((i) => i.platformFee));
  return {
    value,
    courier: Math.max(0, round(value - expected)), // not given back to the customer
    sellerCut,
    refund: ret?.refundedAmount ?? expected,
  };
}

/** What the refund figure means in this state of the return. */
export function refundLabel(ret) {
  if (ret?.returnStatus === "rejected") return "No refund";
  if (ret?.returnStatus !== "approved") return "Refund on approval";
  return ret.paymentStatus === "REFUNDED" ? "Refunded" : "Refund pending";
}
