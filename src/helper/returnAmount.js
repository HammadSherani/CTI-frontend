// Money of a refurbished return: the customer gets the full price back.
const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function returnAmounts(ret) {
  const items = ret?.items || [];
  const sum = (of) => round(items.reduce((total, item) => total + (of(item) || 0), 0));
  const value = sum((i) => (i.price || 0) * (i.quantity || 1));
  return {
    value,
    sellerCut: sum((i) => i.sellerEarnings), // the courier fee paid at shipment is not given back
    refund: ret?.refundedAmount ?? value,
  };
}

/** What the refund figure means in this state of the return. */
export function refundLabel(ret) {
  if (ret?.returnStatus === "rejected") return "No refund";
  if (ret?.returnStatus !== "approved") return "Refund on approval";
  return ret.paymentStatus === "REFUNDED" ? "Refunded" : "Refund pending";
}
