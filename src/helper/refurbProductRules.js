// Refurbished product form rules, the same the server checks.
const MB = 1024 * 1024;

export const MEDIA = {
  images: { noun: "image", max: 10, size: 5, types: ["image/jpeg", "image/png", "image/webp"], names: "JPG, PNG or WEBP" },
  videos: { noun: "video", max: 2, size: 50, types: ["video/mp4", "video/webm", "video/quicktime"], names: "MP4, WebM or MOV" },
};

const plain = (html) => String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();

/** { field: message } for what is wrong; `counts`: images and videos the product would have. */
export function productProblems(form, counts) {
  const e = {};
  const title = form.title.trim();
  const model = form.modelNumber.trim();
  const sku = String(form.sku || "").trim();

  if (!title) e.title = "Title is required";
  else if (title.length < 3) e.title = "Title must be at least 3 characters";

  if (!model) e.modelNumber = "Model Number is required";
  else if (model.length < 2) e.modelNumber = "Model Number must be at least 2 characters";

  if (sku && !/^[\p{L}\p{N} _./-]+$/u.test(sku)) e.sku = "SKU can only contain letters, numbers, spaces and - _ . /";
  if (!plain(form.description)) e.description = "Description is required";
  if (String(form.shortDescription || "").length > 500) e.shortDescription = "Short description cannot be longer than 500 characters";
  if (!form.categoryId) e.categoryId = "Please select a category";
  if (!counts.images) e.images = "Please add at least one product image";
  else if (counts.images > MEDIA.images.max) e.images = `You can add at most ${MEDIA.images.max} images`;
  if (counts.videos > MEDIA.videos.max) e.videos = `You can add at most ${MEDIA.videos.max} videos`;

  const months = Number(form.warranty.months);
  if (form.warranty.type === "yes" && !(Number.isInteger(months) && months >= 1 && months <= 120)) {
    e.warranty = "Warranty must be 1 to 120 months";
  }

  const half = form.attributes.find((a) => Boolean(a.key.trim()) !== Boolean(a.values.trim()));
  if (half) e.attributes = half.key.trim() ? `Specification "${half.key.trim()}" needs a value` : "Every specification value needs a name";

  return e;
}

/** Which of the picked files can be added to `kept` already chosen ones, and why not the rest. */
export function pickFiles(kind, picked, kept) {
  const rules = MEDIA[kind];
  let problem = null;
  const fitting = picked.filter((file) => {
    if (!rules.types.includes(file.type)) problem = `"${file.name}" is not a supported ${rules.noun}. Use ${rules.names}`;
    else if (file.size > rules.size * MB) problem = `"${file.name}" is larger than ${rules.size} MB`;
    else return true;
    return false;
  });
  const room = Math.max(0, rules.max - kept);
  if (fitting.length > room) problem = `You can add at most ${rules.max} ${rules.noun}s`;
  return { accepted: fitting.slice(0, room), problem };
}

/** A message for any failed request. */
export const errorMessage = (err) =>
  err?.response?.data?.message
  || (err?.response ? "The request failed. Please try again." : "Could not reach the server. Check your internet connection and try again.");
