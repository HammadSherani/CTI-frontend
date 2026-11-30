"use client";

import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import axiosInstance from "@/config/axiosInstance";
import { IMAGE_RULES, pickFiles, readApiError } from "./productFormRules";

/**
 * The product's main photos on the variants page: add, remove, choose the main one, then save.
 * They are saved to the product itself, separately from the variants.
 */
export default function MainPhotos({ product, saveUrl, token, needsApproval, onSaved, onDirtyChange }) {
  const saved = (product?.images || []).map((image) => image.url);
  const [draft, setDraft] = useState(null); // null: nothing changed; else the addresses on screen
  const [saving, setSaving] = useState(false);
  const filesRef = useRef(new Map()); // preview address -> newly picked file

  const urls = draft ?? saved;
  const dirty = draft !== null && draft.join("|") !== saved.join("|");

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    const files = filesRef.current;
    return () => files.forEach((_, url) => URL.revokeObjectURL(url));
  }, []);

  const add = (picked) => {
    const { urls: added, problems } = pickFiles(Array.from(picked), IMAGE_RULES, urls.length, filesRef.current);
    if (added.length) setDraft([...urls, ...added]);
    if (problems.length) toast.error(problems[0]);
  };
  const remove = (url) => setDraft(urls.filter((u) => u !== url));
  const makeMain = (url) => setDraft([url, ...urls.filter((u) => u !== url)]);

  const save = async () => {
    if (saving) return;
    if (!urls.length) {
      toast.error("A product needs at least one photo. Add one before saving.");
      return;
    }
    setSaving(true);
    try {
      const form = new FormData();
      const kept = urls.filter((u) => !u.startsWith("blob:"));
      if (kept.length) kept.forEach((u) => form.append("existingImages", u));
      else form.append("existingImages", "[]");
      // the videos stay as they are
      const videos = (product?.videos || []).map((v) => v.url);
      if (videos.length) videos.forEach((u) => form.append("existingVideos", u));
      else form.append("existingVideos", "[]");
      let added = 0;
      form.append("imageOrder", JSON.stringify(urls.map((u) => (u.startsWith("blob:") ? `new:${added++}` : u))));
      urls.filter((u) => u.startsWith("blob:")).forEach((u) => form.append("images", filesRef.current.get(u)));

      const { data } = await axiosInstance.put(saveUrl, form, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      const images = data?.data?.images;
      if (!images) throw new Error("The server did not return the saved photos");
      onSaved(images, saved.filter((u) => !images.some((image) => image.url === u)));
      setDraft(null);
      toast.success(needsApproval ? "Photos saved. The product is sent for admin approval." : "Main photos saved");
    } catch (err) {
      toast.error(err?.response ? readApiError(err).messages[0] : err.message || "Could not save the photos. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="text-xs font-bold text-gray-600 mb-2">Main product photos ({urls.length}/{IMAGE_RULES.maxCount})</p>
      <div className="flex flex-wrap gap-3">
        {urls.map((url, i) => (
          <div key={url} className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
            <img src={url} alt={`Main photo ${i + 1}`} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => remove(url)}
              disabled={saving}
              aria-label="Remove photo"
              title="Remove photo"
              className="absolute top-1 right-1 w-6 h-6 bg-red-500 hover:bg-red-600 rounded-lg text-white flex items-center justify-center"
            >
              <Icon icon="mdi:close" className="w-3.5 h-3.5" />
            </button>
            {i === 0 ? (
              <span className="absolute bottom-1 left-1 text-[9px] bg-black/70 text-white px-1.5 py-0.5 rounded font-bold uppercase">Main</span>
            ) : (
              <button
                type="button"
                onClick={() => makeMain(url)}
                disabled={saving}
                aria-label="Set as main photo"
                title="Set as main photo"
                className="absolute bottom-1 left-1 w-6 h-6 bg-white/90 hover:bg-white rounded-lg text-amber-500 flex items-center justify-center shadow"
              >
                <Icon icon="mdi:star-outline" className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {urls.length < IMAGE_RULES.maxCount && (
          <label className="w-20 h-20 flex flex-col items-center justify-center gap-0.5 border-2 border-dashed border-gray-200 hover:border-primary-400 hover:bg-primary-50/20 rounded-xl cursor-pointer text-gray-400">
            <Icon icon="mdi:camera-plus-outline" className="w-5 h-5" />
            <span className="text-[10px] font-bold">Add</span>
            <input type="file" multiple accept={IMAGE_RULES.accept} className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      <p className="text-[11px] text-gray-400 mt-1.5">
        {IMAGE_RULES.hint}. The star makes a photo the main one.
        {needsApproval && " Saving new photos sends the product for admin approval again."}
      </p>
      {dirty && (
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <button type="button" onClick={save} disabled={saving} className="h-10 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
            {saving ? <Icon icon="mdi:loading" className="animate-spin w-4 h-4" /> : <Icon icon="mdi:content-save-outline" className="w-4 h-4" />}
            Save Photos
          </button>
          <button type="button" onClick={() => setDraft(null)} disabled={saving} className="h-10 px-4 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-bold">
            Undo
          </button>
          <span className="text-[11px] font-semibold text-amber-600">Not saved yet</span>
        </div>
      )}
    </div>
  );
}
