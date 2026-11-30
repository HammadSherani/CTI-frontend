// The order of "sell your device", what each step needs, and the checks on the customer's details.
import { TR_RULES, validatePhone } from './sellerProfileRules';

export const SELL_STEPS = ['Brand', 'Model', 'Variants', 'Condition', 'Upload Media', 'Quote', 'Booking'];

/** The address of a step (1-6). */
export function sellStepPath(step, { categorySlug, brandSlug, modelSlug }) {
  const brands = `/sell-devices/${categorySlug}/brands`;
  const model = `${brands}/${brandSlug}/${modelSlug}`;
  return [brands, `${brands}/${brandSlug}`, model, `${model}/condition`, `${model}/upload-media`, `${model}/quote`][step - 1];
}

/**
 * The first earlier step that still needs something before `step` can be opened, with what to tell
 * the customer, or null when all is ready.
 */
export function unfinishedStep(step, config, info, media) {
  if (step > 3 && info.selectedVariants.length < config.variants.length) {
    return { step: 3, message: 'Please choose your device options first' };
  }
  if (step > 4 && config.categoryQuestions.some((q) => !info.answers[q.questionText])) {
    return { step: 4, message: 'Please answer all condition questions first' };
  }
  if (step > 5 && media.images.length === 0) {
    return { step: 5, message: 'Please add at least one photo of your device' };
  }
  return null;
}

export const MEDIA_RULES = {
  image: { max: 10, maxSize: 10, label: 'pictures', types: ['image/jpeg', 'image/png', 'image/webp'], formats: 'JPG, PNG or WEBP' },
  video: { max: 3, maxSize: 30, label: 'videos', types: ['video/mp4', 'video/quicktime', 'video/webm'], formats: 'MP4, MOV or WEBM' },
};

/** What is wrong with the files being added to the ones already chosen, or null. */
export function mediaProblem(kind, chosen, added) {
  const { max, maxSize, label, types, formats } = MEDIA_RULES[kind];
  if (chosen.length + added.length > max) return `You can upload a maximum of ${max} ${label}.`;
  for (const [index, file] of added.entries()) {
    if (!types.includes(file.type)) return `"${file.name}" is not supported. Please use ${formats}.`;
    if (!file.size) return `"${file.name}" is empty.`;
    if (file.size > maxSize * 1024 * 1024) return `"${file.name}" is larger than ${maxSize}MB.`;
    const twice = [...chosen, ...added.slice(0, index)].some((f) => f.name === file.name && f.size === file.size);
    if (twice) return `"${file.name}" is already added.`;
  }
  return null;
}

/** What is wrong with one field of the customer's details, or ''. The server checks the same. */
export function sellFieldProblem(name, value) {
  const text = String(value || '').trim();
  if (name === 'nameSurname') {
    if (!text) return 'Name & Surname is required';
    if (text.length < 2) return 'Please enter your full name';
    if (text.length > 80) return 'Name & Surname is too long';
    return /^[\p{L}\p{M}\s.'’-]+$/u.test(text) ? '' : 'Name can only contain letters';
  }
  if (name === 'email') {
    if (!text) return 'E-mail is required';
    return text.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? '' : 'Please enter a valid e-mail';
  }
  if (name === 'telephone') return validatePhone(value) || '';
  if (name === 'trIdNumber') {
    if (!text) return 'TR ID Number is required';
    if (!/^\d{11}$/.test(text)) return 'TR ID Number must be exactly 11 digits';
    return text.startsWith('0') ? 'TR ID Number cannot start with 0' : '';
  }
  if (name === 'address') {
    if (text.length < 5) return text ? 'Please enter your full address' : 'Address information is required';
    return text.length > 300 ? 'Address cannot be longer than 300 characters' : '';
  }
  if (name === 'iban') {
    if (!text) return 'IBAN is required';
    return TR_RULES.ibanPattern.test(text.replace(/\s+/g, '').toUpperCase()) ? '' : TR_RULES.ibanMessage;
  }
  return '';
}
