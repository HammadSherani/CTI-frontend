// What a product page shows for the chosen option.
const toUrls = (list) => (list || []).map((item) => item?.url || item).filter(Boolean);

/**
 * Videos, then photos:
 *   an option with its own photos (a color, a size) shows only those, so the same picture does not
 *   appear twice and other colors stay with their color;
 *   an option without photos shows the product's main photos;
 *   a product without options shows its main photos.
 */
export function productGallery(product, variant) {
  const main = toUrls(product?.images);
  const own = toUrls(variant?.images);
  const hasOptions = Boolean(variant?.attributes?.length);
  let photos = hasOptions && own.length ? own : main;
  if (!photos.length) photos = own;
  const media = [...new Set([...toUrls(product?.videos), ...photos])];
  return media.length ? media : ["/assets/placeholder.jpg"];
}

export const isVideo = (url) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

/** Where the first photo is: videos stand in front of it. */
export const firstPhotoIndex = (media) => Math.max(0, media.findIndex((url) => !isVideo(url)));
