// What a product page shows for the chosen option.
const toUrls = (list) => (list || []).map((item) => item?.url || item).filter(Boolean);

// uploads carry a fingerprint of their content in the name ("…-h0123456789abcdef.png")
const fileOf = (url) => url.match(/-h([0-9a-f]{16})\.[A-Za-z0-9]+$/)?.[1] || url;

/**
 * Every photo of the product, then its videos:
 *   the chosen option's own photos first, then the main photos, then the other options' photos;
 *   a product without options: its main photos.
 * The same file uploaded twice appears once.
 */
export function productGallery(product, variant, variants = []) {
  const main = toUrls(product?.images);
  const own = toUrls(variant?.images);
  const others = variants.filter((v) => v?.attributes?.length).flatMap((v) => toUrls(v.images));
  let photos = variant?.attributes?.length ? [...own, ...main, ...others] : main;
  if (!photos.length) photos = [...own, ...others];
  const seen = new Map();
  [...photos, ...toUrls(product?.videos)].forEach((url) => {
    if (!seen.has(fileOf(url))) seen.set(fileOf(url), url);
  });
  return seen.size ? [...seen.values()] : ["/assets/placeholder.jpg"];
}

export const isVideo = (url) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

/** Where the first photo is (0 unless there are only videos). */
export const firstPhotoIndex = (media) => Math.max(0, media.findIndex((url) => !isVideo(url)));
