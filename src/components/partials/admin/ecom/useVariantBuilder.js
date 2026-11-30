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

/** "Color:Green" for a row, or null when the row has no color option. */
const colorKeyOf = (row) => {
  const color = row.combo?.find((c) => c.colorHex || /colou?r/i.test(c.name));
  return color ? `${color.name}:${color.value}` : null;
};

const hasSameImages = (a, b) => {
  const urlsA = (a.existingImages || []).map((i) => i.url);
  const urlsB = (b.existingImages || []).map((i) => i.url);
  const filesA = a.imageFiles || [];
  const filesB = b.imageFiles || [];
  return (
    urlsA.length === urlsB.length &&
    filesA.length === filesB.length &&
    urlsA.every((url, i) => url === urlsB[i]) &&
    filesA.every((file, i) => file === filesB[i])
  );
};

/* ────────────────────────────────────────────────────────────
   HOOK
──────────────────────────────────────────────────────────── */
/**
 * @param {Array} initialVariants — from API (edit mode)
 * @param {Object} [options]
 * @param {boolean} [options.shareColorImages] — a photo added to one variant is
 *   also added to the other variants of that color
 */
export function useVariantBuilder(initialVariants = [], product = null, { shareColorImages = false } = {}) {
  const fallbackRow = useMemo(() => {
    const defaultVariant = initialVariants?.find(v => v.isDefault || !v.attributes?.length) || initialVariants?.[0];
    const basePrice = defaultVariant ? String(defaultVariant.price || "") : String(product?.summary?.minSalePrice || product?.summary?.minPrice || product?.price || "");
    const baseStock = defaultVariant ? String(defaultVariant.stock || "") : String(product?.stock || "");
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
        stock:              String(v.stock || ""),
        discountPercentage: String(v.discountPercentage || ""),
        sku:                v.sku || "",
        existingImages:     v.images || [],
        imageFiles:         [],
        specs:              v.specs || [],
      };
    });
    return seed;
  });

  /* ── Explicitly removed combo keys (user clicked ✕ on a row) ── */
  const [excludedKeys, setExcludedKeys] = useState(() => new Set());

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
        };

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
    const skus = new Map();
    rows.forEach((r, idx) => {
      const row = rows.length > 1 ? `${r.label || `Variant ${idx + 1}`}: ` : "";
      const stock = Number(r.stock);
      const discount = Number(r.discountPercentage || 0);
      if (r.price !== "" && r.price !== undefined && !(Number(r.price) >= 0))
        errors[`${r.key}_price`] = `${row}price must be a number of 0 or more`;
      if (r.stock === "" || !Number.isInteger(stock) || stock < 0)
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
        images:             r.existingImages || [],
        isDefault:          r.key === "default" || idx === 0,
        specs:              r.specs || [],  // include dynamic specs
      })),
    [rows]
  );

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
    setSelectedAttrs((prev) => {
      const list = prev[type] || [];
      const exists = list.find((v) => v.label === val.label);
      return {
        ...prev,
        [type]: exists ? list.filter((v) => v.label !== val.label) : [...list, val],
      };
    });
  }, []);

  /** Add a custom value (from free-text input) */
  const addCustomValue = useCallback((type, val) => {
    setSelectedAttrs((prev) => {
      const list = prev[type] || [];
      if (list.find((v) => v.label === val.label)) return prev;
      return { ...prev, [type]: [...list, val] };
    });
  }, []);

  /** Remove a specific value label from a type */
  const removeAttrValue = useCallback((type, label) => {
    setSelectedAttrs((prev) => ({
      ...prev,
      [type]: (prev[type] || []).filter((v) => v.label !== label),
    }));
  }, []);

  /** Update a single field in a variant row */
  const updateRow = useCallback((key, field, value) => {
    setRowData((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || fallbackRow), [field]: value },
    }));
  }, [fallbackRow]);

  /**
   * Add photos to a variant. With shareColorImages they also go to same-color
   * variants whose photos still match this one, so a variant the admin has
   * customized keeps its own photos.
   */
  const addRowImages = useCallback((key, files) => {
    const source = rows.find((r) => r.key === key);
    if (!source) return;

    const sourceColor = shareColorImages ? colorKeyOf(source) : null;
    const targets = sourceColor
      ? rows.filter((r) => colorKeyOf(r) === sourceColor && hasSameImages(r, source))
      : [source];

    setRowData((prev) => {
      const next = { ...prev };
      targets.forEach(({ key: rowKey, label, combo, ...data }) => {
        next[rowKey] = { ...data, imageFiles: [...(data.imageFiles || []), ...files] };
      });
      return next;
    });
  }, [rows, shareColorImages]);

  /** Bulk-fill price/stock/discount across all current rows */
  const bulkFill = useCallback(
    ({ price, stock, discountPercentage }) => {
      setRowData((prev) => {
        const next = { ...prev };
        rows.forEach(({ key }) => {
          next[key] = {
            ...(next[key] || fallbackRow),
            ...(price              !== undefined && { price }),
            ...(stock              !== undefined && { stock }),
            ...(discountPercentage !== undefined && { discountPercentage }),
          };
        });
        return next;
      });
    },
    [rows, fallbackRow]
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
    summary,
    // Actions
    setWantsVariants,
    toggleAttrType,
    toggleAttrValue,
    addCustomValue,
    removeAttrValue,
    updateRow,
    addRowImages,
    updateRowAttribute,
    removeRowAttribute,
    bulkFill,
    removeRow,
    validate,
    serialise,
  };
}