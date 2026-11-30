// What a product page shows for the chosen option.
const toUrls = (list) => (list || []).map((item) => item?.url || item).filter(Boolean);

// uploads carry a fingerprint of their content in the name ("…-h0123456789abcdef.png")
const fileOf = (url) => url.match(/-h([0-9a-f]{16})\.[A-Za-z0-9]+$/)?.[1] || url;

/**
 * Videos, then photos:
 *   an option (a color, a size): its own photos first, then the product's main photos. Other colors'
 *   photos stay with their color;
 *   a product without options: its main photos.
 * The same file uploaded twice appears once.
 */
export function productGallery(product, variant) {
  const main = toUrls(product?.images);
  const own = toUrls(variant?.images);
  const hasOptions = Boolean(variant?.attributes?.length);
  let photos = hasOptions ? [...own, ...main] : main;
  if (!photos.length) photos = own;
  const seen = new Map();
  [...toUrls(product?.videos), ...photos].forEach((url) => {
    if (!seen.has(fileOf(url))) seen.set(fileOf(url), url);
  });
  return seen.size ? [...seen.values()] : ["/assets/placeholder.jpg"];
}

export const isVideo = (url) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

/** Where the first photo is: videos stand in front of it. */
export const firstPhotoIndex = (media) => Math.max(0, media.findIndex((url) => !isVideo(url)));
