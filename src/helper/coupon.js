// What a coupon changed on an order. Items keep the paid price; `originalPrice` and `couponDiscount`
// say what it was before.
const round = (value) => Math.round(value * 100) / 100;

/** The items' value before any coupon. */
export const itemsBeforeCoupon = (order) =>
  round((order?.items || []).reduce((sum, item) => sum + (item.originalPrice || item.price || 0) * (item.quantity || 1), 0));

/** What the coupon took off these items (a seller sees only their own items, so only their part). */
export const couponDiscount = (order) =>
  round((order?.items || []).reduce((sum, item) => sum + (item.couponDiscount || 0), 0));
