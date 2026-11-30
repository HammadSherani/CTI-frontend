// The steps of "sell your device": the choices kept between pages and the chosen photos and videos.
const KEY = 'sell_device_info';

const same = (a, b) => decodeURIComponent(a || '').toLowerCase() === decodeURIComponent(b || '').toLowerCase();

/** The saved choices for this device, or null. */
export function readSellInfo(brandSlug, modelSlug) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return saved && same(saved.brand, brandSlug) && same(saved.model, modelSlug) ? saved : null;
  } catch {
    return null;
  }
}

export const writeSellInfo = (info) => sessionStorage.setItem(KEY, JSON.stringify(info));
export const clearSellInfo = () => sessionStorage.removeItem(KEY);

/**
 * Brings the saved choices in line with what is configured now: an option or answer that the admin
 * has since changed is dropped, so the customer is asked again.
 */
export function syncSellInfo(config, { categorySlug, brandSlug, modelSlug }) {
  const saved = readSellInfo(brandSlug, modelSlug) || {};
  const selectedVariants = config.variants.flatMap(({ key, values }) =>
    (saved.selectedVariants || []).filter((v) => v.key === key && values.includes(v.value)).slice(0, 1));
  const answers = Object.fromEntries(config.categoryQuestions.flatMap(({ questionText, options }) => {
    const answer = saved.answers?.[questionText];
    return options.some((o) => o.value === answer) ? [[questionText, answer]] : [];
  }));
  const info = {
    brand: brandSlug,
    model: modelSlug,
    category: categorySlug,
    brandId: config.brand._id,
    modelId: config.model._id,
    categoryId: config.categoryId,
    selectedVariants,
    answers,
  };
  writeSellInfo(info);
  return info;
}

// Files cannot be saved in the browser's storage, so they are held while the page stays open.
let media = { device: '', images: [], videos: [] };
const deviceKey = (brandSlug, modelSlug) => `${brandSlug}/${modelSlug}`.toLowerCase();

/** The files chosen for this device (another device's files are never returned). */
export function getSellMedia(brandSlug, modelSlug) {
  return media.device === deviceKey(brandSlug, modelSlug) ? media : { images: [], videos: [] };
}

export function setSellMedia(brandSlug, modelSlug, images, videos) {
  media = { device: deviceKey(brandSlug, modelSlug), images, videos };
}

export const clearSellMedia = () => { media = { device: '', images: [], videos: [] }; };
