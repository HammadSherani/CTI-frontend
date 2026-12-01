/**
 * useVariantBuilder.js  (v3 — Multi-Attribute + Cartesian Product)
 *
 * State model:
 *   selectedAttrs: { [type]: AttrValue[] }    — which attributes & values are chosen
 *   rowData:       { [compositeKey]: RowData } — per-variant price/stock/etc.
 *
 * A "composite key" is the sorted join of all attribute name:value pairs,
 * e.g.  "Color:Black|Size:M"
 */

"use client";

import { useState, useMemo, useCallback } from "react";

/* ────────────────────────────────────────────────────────────
   HELPERS
──────────────────────────────────────────────────────────── */
/**
 * Build a stable composite key from an array of { name, label, hex? }.
 * Sorted by name so order never matters.
 */
export const makeComboKey = (attrs) =>
  [...attrs]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => `${a.name}:${a.label}`)
    .join("|");

/**
 * Cartesian product of multiple arrays.
 * cartesian([[A,B],[X,Y]]) → [[A,X],[A,Y],[B,X],[B,Y]]
 */
const cartesian = (groups) =>
  groups.reduce(
    (acc, group) => acc.flatMap((existing) => group.map((v) => [...existing, v])),
    [[]]
  );

const DEFAULT_ROW = {
  price: "",
  stock: "",
  discountPercentage: "",
  sku: "",
  existingImages: [],
  imageFiles: [],
  specs: [],  // dynamic key-value specs (additive)
};

/** The color option among a row's options, if it has one. */
const colorOf = (options) => options?.find((c) => c.colorHex || /colou?r/i.test(c.name));
/** "Color:Green" for a row, or null when the row has no color option. */
const colorKeyOf = (row) => {
  const color = colorOf(row.combo);
  return color ? `${color.name}:${color.value}` : null;
};

export const MAX_PHOTOS = 5;

/** The photos of one color: everything any of its variants has, once each. */
const mergePhotos = (list) => {
  const existing = new Map();
  const picked = new Set();
  list.forEach((d) => {
    (d.existingImages || []).forEach((image) => existing.set(image.url, image));
    (d.imageFiles || []).forEach((file) => picked.add(file));
  });
  const existingImages = [...existing.values()].slice(0, MAX_PHOTOS);
  return { existingImages, imageFiles: [...picked].slice(0, MAX_PHOTOS - existingImages.length) };
};

/**
 * Adds the new photos to a form. A photo several variants share is sent once, with the rows it
 * belongs to.
 */
export const appendVariantImages = (formData, rows) => {
  const rowsByFile = new Map();
  rows.forEach((row, idx) => {
    (row.imageFiles || []).forEach((file) => rowsByFile.set(file, [...(rowsByFile.get(file) || []), idx]));
  });
  const targets = [];
  rowsByFile.forEach((rowIndexes, file) => {
    formData.append(`variantSharedImage_${targets.length}`, file);
    targets.push(rowIndexes);
  });
  formData.append("imageTargets", JSON.stringify(targets));
};

/** Combinations of the saved options that have no saved variant (never added, or removed) */
const unsavedKeys = (variants) => {
  const saved = (variants || []).filter((v) => v.attributes?.length);
  const keyOf = (attrs) => makeComboKey(attrs.map((a) => ({ name: a.name, label: a.value })));
  const values = {};
  saved.forEach((v) => v.attributes.forEach((a) => { (values[a.name] ||= new Set()).add(a.value); }));
  if (!saved.length) return new Set();
  const savedKeys = new Set(saved.map((v) => keyOf(v.attributes)));
  const all = cartesian(Object.entries(values).map(([name, set]) => [...set].map((value) => ({ name, value }))));
  return new Set(all.map(keyOf).filter((key) => !savedKeys.has(key)));
};

/* ────────────────────────────────────────────────────────────
   HOOK
──────────────────────────────────────────────────────────── */
/**
 * @param {Array} initialVariants — from API (edit mode)
 * Photos belong to a color: every size (or other option) of that color uses the same ones.
 */
export function useVariantBuilder(initialVariants = [], product = null) {
  const fallbackRow = useMemo(() => {
    const defaultVariant = initialVariants?.find(v => v.isDefault || !v.attributes?.length) || initialVariants?.[0];
    const basePrice = defaultVariant ? String(defaultVariant.price || "") : String(product?.summary?.minSalePrice || product?.summary?.minPrice || product?.price || "");
    const baseStock = defaultVariant ? String(defaultVariant.stock ?? 0) : String(product?.stock || 0);
    const baseDiscount = defaultVariant ? String(defaultVariant.discountPercentage || "") : String(product?.discountPercentage || "");
    const baseImages = defaultVariant ? (defaultVariant.images || []) : [];

    return {
      ...DEFAULT_ROW,
      price: basePrice,
      stock: baseStock,
      discountPercentage: baseDiscount,
      existingImages: baseImages,
    };
  }, [initialVariants, product]);


  /* ── Does the seller want attribute-based variants? ── */
  const [wantsVariants, setWantsVariants] = useState(() => {
    if (!initialVariants?.length) return false;
    // If any variant has attributes, the seller chose variants
    return initialVariants.some((v) => v.attributes?.length > 0);
  });

  /* ── Multi-attribute selection: { Color: [{label,hex?}], Size: [{label}] } ── */
  const [selectedAttrs, setSelectedAttrs] = useState(() => {
    if (!initialVariants?.length) return {};
    const map = {};
    initialVariants.forEach((v) => {
      (v.attributes || []).forEach((a) => {
        if (!map[a.name]) map[a.name] = [];
        if (!map[a.name].find((x) => x.label === a.value)) {
          map[a.name].push({ label: a.value, hex: a.colorHex || null });
        }
      });
    });
    return map;
  });

  /* ── Per-row data keyed by composite key or "default" ── */
  const [rowData, setRowData] = useState(() => {
    if (!initialVariants?.length) return {};
    const seed = {};
    initialVariants.forEach((v) => {
      const key =
        v.attributes?.length
          ? makeComboKey(v.attributes.map((a) => ({ name: a.name, label: a.value })))
          : "default";
      seed[key] = {
        _id:                v._id,
        price:              String(v.price || ""),
        stock:              String(v.stock ?? ""),
        discountPercentage: String(v.discountPercentage || ""),
        sku:                v.sku || "",
        existingImages:     v.images || [],
        imageFiles:         [],
        specs:              v.specs || [],
      };
    });
    // sizes of one color saved with different photos are brought together
    const byColor = new Map();
    initialVariants.forEach((v) => {
      const color = colorOf(v.attributes);
      if (!color) return;
      const key = makeComboKey(v.attributes.map((a) => ({ name: a.name, label: a.value })));
      const colorKey = `${color.name}:${color.value}`;
      byColor.set(colorKey, [...(byColor.get(colorKey) || []), key]);
    });
    byColor.forEach((keys) => {
      const photos = mergePhotos(keys.map((key) => seed[key]));
      keys.forEach((key) => { seed[key] = { ...seed[key], ...photos }; });
    });
    return seed;
  });

  /* ── Combo keys without a row: removed with ✕, or not among the saved variants ── */
  const [excludedKeys, setExcludedKeys] = useState(() => unsavedKeys(initialVariants));

  /** Unticking or ticking a value brings back its combinations */
  const restoreValue = useCallback((type, label) => {
    setExcludedKeys((prev) => new Set([...prev].filter((key) => !key.split("|").includes(`${type}:${label}`))));
  }, []);

  /* ──────────────────────────────────────────────────
     COMPUTED ROWS
  ────────────────────────────────────────────────── */
  const rows = useMemo(() => {
    // No variant mode → single Default Variant row
    if (!wantsVariants) {
      return [
        {
          key:   "default",
          label: "Default Variant",
          combo: [],
          ...(rowData["default"] || fallbackRow),
        },
      ];
    }

    const attrTypes  = Object.keys(selectedAttrs).sort();
    const valueGroups = attrTypes.map((type) =>
      (selectedAttrs[type] || []).map((v) => ({ ...v, type }))
    );

    // Nothing selected yet → still show default row
    if (!valueGroups.length || valueGroups.some((g) => g.length === 0)) {
      return [
        {
          key:   "default",
          label: "Default Variant",
          combo: [],
          ...(rowData["default"] || fallbackRow),
        },
      ];
    }

    // Generate all combinations
    const liveDefaultRow = rowData["default"] || fallbackRow;

    return cartesian(valueGroups)
      .map((combo) => {
        const attrs = combo.map((v) => ({ name: v.type, label: v.label, hex: v.hex || null }));
        const key   = makeComboKey(attrs);
        const label = attrs.map((a) => a.label).join(" / ");

        const inheritedData = {
          ...liveDefaultRow,
          _id: undefined, // Do NOT inherit the ID of the default variant
          sku: "", // Reset SKU because SKUs must be unique for each variant
          stock: "0", // another variant's pieces are not this one's
          // no photos of its own yet: the store shows the product's main photos
          existingImages: [],
          imageFiles: [],
        };
        // a new size of a color takes that color's photos, not the base photos
        const color = colorOf(attrs.map((a) => ({ ...a, colorHex: a.hex })));
        if (color) {
          const colorKey = `${color.name}:${color.label}`;
          const sameColor = Object.entries(rowData).filter(([k]) => k.split("|").includes(colorKey)).map(([, d]) => d);
          Object.assign(inheritedData, mergePhotos(sameColor));
        }

        return {
          key,
          label,
          combo: attrs.map((a) => ({ name: a.name, value: a.label, colorHex: a.hex || null })),
          ...(rowData[key] || inheritedData),
        };
      })
      // Filter out rows the user explicitly removed
      .filter((r) => !excludedKeys.has(r.key));
  }, [wantsVariants, selectedAttrs, rowData, excludedKeys, fallbackRow]);

  /* ──────────────────────────────────────────────────
     SUMMARY
  ────────────────────────────────────────────────── */
  const summary = useMemo(() => {
    const prices = rows.map((r) => Number(r.price)).filter((p) => p > 0);
    const stocks = rows.map((r) => Number(r.stock)).filter((s) => !isNaN(s));
    return {
      variantCount: rows.length,
      minPrice:     prices.length ? Math.min(...prices) : 0,
      maxPrice:     prices.length ? Math.max(...prices) : 0,
      totalStock:   stocks.reduce((a, b) => a + b, 0),
    };
  }, [rows]);

  /* ──────────────────────────────────────────────────
     VALIDATION
  ────────────────────────────────────────────────── */
  const validate = useCallback(() => {
    const errors = {};
    // every color needs at least one photo
    const photographed = new Map();
    rows.forEach((r) => {
      const key = colorKeyOf(r);
      if (key) photographed.set(key, photographed.get(key) || Boolean(r.existingImages?.length || r.imageFiles?.length));
    });
    photographed.forEach((hasPhoto, key) => {
      if (!hasPhoto) errors[`${key}_photos`] = `${key.slice(key.indexOf(":") + 1)}: add at least one photo for this color`;
    });
    const skus = new Map();
    rows.forEach((r, idx) => {
      const row = rows.length > 1 ? `${r.label || `Variant ${idx + 1}`}: ` : "";
      const stock = Number(r.stock || 0); // empty means 0
      const discount = Number(r.discountPercentage || 0);
      if (r.price !== "" && r.price !== undefined && !(Number(r.price) >= 0))
        errors[`${r.key}_price`] = `${row}price must be a number of 0 or more`;
      if (!Number.isInteger(stock) || stock < 0)
        errors[`${r.key}_stock`] = `${row}enter the stock as a whole number of 0 or more`;
      if (!(discount >= 0 && discount <= 90))
        errors[`${r.key}_discount`] = `${row}discount must be between 0 and 90%`;
      const sku = String(r.sku || "").trim().toUpperCase();
      if (sku.length > 60) errors[`${r.key}_sku`] = `${row}SKU cannot be longer than 60 characters`;
      else if (sku && skus.has(sku)) errors[`${r.key}_sku`] = `${row}SKU "${sku}" is used twice`;
      else if (sku) skus.set(sku, idx);
    });
    return errors;
  }, [rows]);

  /* ──────────────────────────────────────────────────
     SERIALISE
  ────────────────────────────────────────────────── */
  const serialise = useCallback(
    () =>
      rows.map((r, idx) => ({
        _id:                r._id,
        attributes:         r.combo,
        price:              Number(r.price),
        stock:              Number(r.stock || 0),
        discountPercentage: Number(r.discountPercentage || 0),
        sku:                r.sku?.trim() || undefined,
        // a variant without options carries the product's own photos
        images:             r.combo.length
          ? r.existingImages || []
          : (product?.images || []).map(({ url, publicId }) => ({ url, publicId })),
        isDefault:          r.key === "default" || idx === 0,
        specs:              r.specs || [],  // include dynamic specs
      })),
    [rows, product]
  );

  /** Forgets saved photos that were deleted from the product */
  const dropImages = useCallback((urls) => {
    if (!urls.length) return;
    setRowData((prev) => Object.fromEntries(Object.entries(prev).map(([key, data]) => [
      key,
      { ...data, existingImages: (data.existingImages || []).filter((image) => !urls.includes(image.url)) },
    ])));
  }, []);

  /* ──────────────────────────────────────────────────
     MUTATORS
  ────────────────────────────────────────────────── */
  /** Toggle an attribute TYPE on/off (e.g. "Color") */
  const toggleAttrType = useCallback((type) => {
    setSelectedAttrs((prev) => {
      const next = { ...prev };
      if (next[type]) {
        delete next[type];
      } else {
        next[type] = [];
      }
      return next;
    });
  }, []);

  /** Toggle a specific value within an attribute type */
  const toggleAttrValue = useCallback((type, val) => {
    restoreValue(type, val.label);
    setSelectedAttrs((prev) => {
      const list = prev[type] || [];
      const exists = list.find((v) => v.label === val.label);
      return {
        ...prev,
        [type]: exists ? list.filter((v) => v.label !== val.label) : [...list, val],
      };
    });
  }, [restoreValue]);

  /** Add a custom value (from free-text input) */
  const addCustomValue = useCallback((type, val) => {
    restoreValue(type, val.label);
    setSelectedAttrs((prev) => {
      const list = prev[type] || [];
      if (list.find((v) => v.label === val.label)) return prev;
      return { ...prev, [type]: [...list, val] };
    });
  }, [restoreValue]);

  /** Remove a specific value label from a type */
  const removeAttrValue = useCallback((type, label) => {
    restoreValue(type, label);
    setSelectedAttrs((prev) => ({
      ...prev,
      [type]: (prev[type] || []).filter((v) => v.label !== label),
    }));
  }, [restoreValue]);

  /** What is stored for a row: its values as shown, without the computed ones */
  const dataOf = useCallback((key) => {
    const row = rows.find((r) => r.key === key);
    if (!row) return fallbackRow;
    const { key: _key, label: _label, combo: _combo, ...data } = row;
    return data;
  }, [rows, fallbackRow]);

  /** Update a single field in a variant row */
  const updateRow = useCallback((key, field, value) => {
    setRowData((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || dataOf(key)), [field]: value },
    }));
  }, [dataOf]);

  /** Colors with their variants and shared photos; empty when there is no color option */
  const colors = useMemo(() => {
    const groups = new Map();
    rows.forEach((row) => {
      const key = colorKeyOf(row);
      if (!key) return;
      const color = colorOf(row.combo);
      if (!groups.has(key)) groups.set(key, { key, name: color.value, hex: color.colorHex, rows: [] });
      groups.get(key).rows.push(row);
    });
    return [...groups.values()].map((group) => ({ ...group, ...mergePhotos(group.rows) }));
  }, [rows]);

  /** Changes the photos of a color on all its variants */
  const setColorPhotos = useCallback((colorKey, change) => {
    const group = rows.filter((r) => colorKeyOf(r) === colorKey);
    if (!group.length) return;
    setRowData((prev) => {
      const next = { ...prev };
      group.forEach((row) => { next[row.key] = prev[row.key] || dataOf(row.key); });
      const photos = change(mergePhotos(group.map((row) => next[row.key])));
      // also sizes that are unticked for now, so old photos do not come back with them
      Object.keys(next).forEach((key) => {
        if (key.split("|").includes(colorKey)) next[key] = { ...next[key], ...photos };
      });
      return next;
    });
  }, [rows, dataOf]);

  const addColorImages = useCallback((colorKey, added) => {
    setColorPhotos(colorKey, (photos) => ({ ...photos, imageFiles: [...photos.imageFiles, ...added] }));
  }, [setColorPhotos]);

  /** `image`: a saved one ({ url }) or a newly picked file */
  const removeColorImage = useCallback((colorKey, image) => {
    setColorPhotos(colorKey, (photos) => ({
      existingImages: photos.existingImages.filter((i) => i !== image && !(image.url && i.url === image.url)),
      imageFiles: photos.imageFiles.filter((f) => f !== image),
    }));
  }, [setColorPhotos]);

  /** Add photos to a variant without a color option */
  const addRowImages = useCallback((key, added) => {
    setRowData((prev) => {
      const data = prev[key] || dataOf(key);
      return { ...prev, [key]: { ...data, imageFiles: [...(data.imageFiles || []), ...added] } };
    });
  }, [dataOf]);

  /** Bulk-fill price/stock/discount across all current rows */
  const bulkFill = useCallback(
    ({ price, stock, discountPercentage }) => {
      setRowData((prev) => {
        const next = { ...prev };
        rows.forEach(({ key }) => {
          next[key] = {
            ...(next[key] || dataOf(key)),
            ...(price              !== undefined && { price }),
            ...(stock              !== undefined && { stock }),
            ...(discountPercentage !== undefined && { discountPercentage }),
          };
        });
        return next;
      });
    },
    [rows, dataOf]
  );

  const updateRowAttribute = useCallback((key, attrName, value, colorHex) => {
    setRowData((prev) => {
      const row = prev[key] || fallbackRow;
      const currentCombo = row.combo || [];
      const exists = currentCombo.find(c => c.name === attrName);

      let newCombo;
      if (exists) {
        newCombo = currentCombo.map(c =>
          c.name === attrName ? { ...c, value, colorHex: colorHex || null } : c
        );
      } else {
        newCombo = [...currentCombo, { name: attrName, value, colorHex: colorHex || null }];
      }

      const newAttrs = newCombo.map(c => ({ name: c.name, label: c.value, hex: c.colorHex }));
      const newKey = makeComboKey(newAttrs);

      const next = { ...prev };
      next[newKey] = {
        ...row,
        combo: newCombo
      };
      if (key !== newKey) {
        delete next[key];
      }
      return next;
    });
  }, [fallbackRow]);

  const removeRowAttribute = useCallback((key, attrName) => {
    setRowData((prev) => {
      const row = prev[key] || fallbackRow;
      const currentCombo = row.combo || [];
      const newCombo = currentCombo.filter(c => c.name !== attrName);

      const newAttrs = newCombo.map(c => ({ name: c.name, label: c.value, hex: c.colorHex }));
      const newKey = newCombo.length ? makeComboKey(newAttrs) : "default";

      const next = { ...prev };
      next[newKey] = {
        ...row,
        combo: newCombo
      };
      if (key !== newKey) {
        delete next[key];
      }
      return next;
    });
  }, [fallbackRow]);

  /** Remove a specific combo row — adds its key to excludedKeys */
  const removeRow = useCallback((key) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  return {
    // State
    wantsVariants,
    selectedAttrs,
    rows,
    colors,
    summary,
    // Actions
    setWantsVariants,
    toggleAttrType,
    toggleAttrValue,
    addCustomValue,
    removeAttrValue,
    updateRow,
    addRowImages,
    addColorImages,
    removeColorImage,
    dropImages,
    updateRowAttribute,
    removeRowAttribute,
    bulkFill,
    removeRow,
    validate,
    serialise,
  };
}