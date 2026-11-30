"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useParams } from 'next/navigation';
import { Icon } from '@iconify/react';
import Breadcrumb from '@/components/ui/Breadcrumb';
import SellSteps from '@/components/website/sell/SellSteps';
import { getSellMedia, setSellMedia } from '@/helper/sellDevice';
import { MEDIA_RULES, mediaProblem } from '@/helper/sellSteps';
import useSellStep from '@/hooks/useSellStep';
import SellStepStatus from '@/components/website/sell/SellStepStatus';

const toPreview = (file) => ({
  name: file.name,
  size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
  preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
  file,
});

export default function UploadMediaPage() {
  const router = useRouter();
  const { categorySlug, brandSlug, modelSlug } = useParams();
  const { config, info: deviceInfo, failed, retry } = useSellStep(5);
  const [images, setImages] = useState([]);   // preview objects: { name, size, preview, file }
  const [videos, setVideos] = useState([]);   // preview objects: { name, size, file }
  const [errorMsg, setErrorMsg] = useState('');

  const modelName = config?.model.name || modelSlug?.replace(/-/g, ' ');

  useEffect(() => {
    const kept = getSellMedia(brandSlug, modelSlug);
    setImages(kept.images.map(toPreview));
    setVideos(kept.videos.map(toPreview));
  }, [brandSlug, modelSlug]);

  const keep = (nextImages, nextVideos) => {
    setImages(nextImages);
    setVideos(nextVideos);
    setSellMedia(brandSlug, modelSlug, nextImages.map(i => i.file), nextVideos.map(v => v.file));
  };

  // adds the chosen files, or says what is wrong with them
  const addFiles = (e, kind) => {
    const files = Array.from(e.target.files);
    e.target.value = ''; // the same file can be chosen again after removing it
    if (!files.length) return;
    const list = kind === 'image' ? images : videos;
    const problem = mediaProblem(kind, list.map(item => item.file), files);
    setErrorMsg(problem || '');
    if (problem) return;

    const added = [...list, ...files.map(toPreview)];
    if (kind === 'image') keep(added, videos);
    else keep(images, added);
  };

  const handleImageUpload = (e) => addFiles(e, 'image');
  const handleVideoUpload = (e) => addFiles(e, 'video');
  const removeImage = (index) => { setErrorMsg(''); keep(images.filter((_, i) => i !== index), videos); };
  const removeVideo = (index) => { setErrorMsg(''); keep(images, videos.filter((_, i) => i !== index)); };

  const handleNext = () => {
    if (!images.length) {
      setErrorMsg('Please add at least one photo of your device.');
      return;
    }
    router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}/${modelSlug}/quote`);
  };

  if (!config || !deviceInfo) return <SellStepStatus failed={failed} retry={retry} />;

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="px-6 md:px-12 py-3 bg-white border-b border-gray-100">
        <Breadcrumb />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <SellSteps current={5} />

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Left Column: Upload Media */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 md:p-8 space-y-8 animate-in fade-in duration-200">
              
              <div>
                <h3 className="text-2xl font-black text-gray-900">
                  Upload Device Media
                </h3>
                <p className="text-gray-500 text-sm mt-1">
                  Upload images and videos of your device to verify its physical condition.
                </p>
              </div>

              {errorMsg && (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-semibold flex items-center gap-2">
                  <Icon icon="lucide:alert-circle" className="text-lg" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Upload Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Pictures Upload Section */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-gray-800 text-base">Pictures <span className="text-red-500">*</span></span>
                    <span className="text-xs font-bold text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full">
                      {images.length} / 10 Max
                    </span>
                  </div>

                  <label className="border-2 border-dashed border-gray-200 hover:border-primary-500 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-primary-50/10 group">
                    <input 
                      type="file" 
                      accept={MEDIA_RULES.image.types.join(',')} 
                      multiple 
                      onChange={handleImageUpload} 
                      className="hidden" 
                      disabled={images.length >= 10}
                    />
                    <Icon icon="lucide:camera" className="text-gray-400 group-hover:text-primary-600 text-3xl mb-2 transition" />
                    <span className="text-sm font-bold text-gray-700">Upload Pictures</span>
                    <span className="text-xs text-gray-400 mt-1">{MEDIA_RULES.image.formats}, up to {MEDIA_RULES.image.maxSize}MB each</span>
                  </label>

                  {/* Images Preview list */}
                  <div className="grid grid-cols-3 gap-3">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-gray-100 group">
                        <img src={img.preview} alt="Upload preview" className="object-cover w-full h-full" />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition"
                          aria-label={`Remove ${img.name}`}
                        >
                          <Icon icon="lucide:x" className="text-xs" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Videos Upload Section */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-gray-800 text-base">Videos <span className="text-gray-400 text-xs font-semibold">(optional)</span></span>
                    <span className="text-xs font-bold text-gray-400 bg-gray-50 px-2.5 py-1 rounded-full">
                      {videos.length} / 3 Max
                    </span>
                  </div>

                  <label className="border-2 border-dashed border-gray-200 hover:border-primary-500 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-primary-50/10 group">
                    <input 
                      type="file" 
                      accept={MEDIA_RULES.video.types.join(',')} 
                      multiple 
                      onChange={handleVideoUpload} 
                      className="hidden" 
                      disabled={videos.length >= 3}
                    />
                    <Icon icon="lucide:video" className="text-gray-400 group-hover:text-primary-600 text-3xl mb-2 transition" />
                    <span className="text-sm font-bold text-gray-700">Upload Videos</span>
                    <span className="text-xs text-gray-400 mt-1">{MEDIA_RULES.video.formats}, up to {MEDIA_RULES.video.maxSize}MB each</span>
                  </label>

                  {/* Videos Preview list */}
                  <div className="space-y-2">
                    {videos.map((vid, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl relative group">
                        <Icon icon="lucide:video" className="text-primary-600 text-xl" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">{vid.name}</p>
                          <p className="text-[10px] text-gray-400">{vid.size}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeVideo(idx)}
                          className="bg-gray-200 hover:bg-red-500 hover:text-white text-gray-500 rounded-full p-1 transition"
                        >
                          <Icon icon="lucide:x" className="text-xs" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {!images.length && (
                <p className="text-sm text-amber-700 font-semibold">Add at least one clear photo of your device to continue.</p>
              )}

              {/* Next step button */}
              <div className="flex items-center justify-between pt-6 border-t border-gray-100">
                <button
                  onClick={() => router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}/${modelSlug}/condition`)}
                  className="px-6 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition cursor-pointer flex items-center gap-2"
                >
                  <Icon icon="lucide:chevron-left" />
                  <span>Previous Step</span>
                </button>
                <button
                  onClick={handleNext}
                  disabled={!images.length}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-extrabold py-3 px-8 rounded-2xl transition shadow-md hover:shadow-lg cursor-pointer flex items-center gap-2 disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <span>Get Quote</span>
                  <Icon icon="lucide:arrow-right" />
                </button>
              </div>

            </div>
          </div>

          {/* Right Column: Selected Device Details */}
          <div className="lg:col-span-1 space-y-6 lg:sticky lg:top-6">
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-50 pb-4">
                <h4 className="font-black text-gray-900 text-lg">Device Details</h4>
              </div>

              {/* Details List */}
              <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-400 font-semibold">Brand</span>
                  <span className="font-extrabold text-gray-800 capitalize">{brandSlug}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-400 font-semibold">Model</span>
                  <span className="font-extrabold text-gray-800 capitalize">{modelName}</span>
                </div>
                {deviceInfo.selectedVariants?.map((v, i) => (
                  <div key={i} className="flex justify-between items-center text-sm">
                    <span className="text-gray-400 font-semibold">{v.key}</span>
                    <span className="font-extrabold text-gray-800">{v.value}</span>
                  </div>
                ))}
                <div className="flex justify-between items-center text-sm pt-2 border-t border-gray-50">
                  <span className="text-gray-400 font-semibold">Media Uploaded</span>
                  <span className="font-extrabold text-gray-800">{images.length} Pics, {videos.length} Vids</span>
                </div>
              </div>
            </div>

            {/* Trust Badge */}
            <div className="bg-gradient-to-br from-primary-600 to-primary-700 text-white rounded-3xl p-6 shadow-md relative overflow-hidden">
              <div className="absolute right-0 bottom-0 translate-x-4 translate-y-4 opacity-10">
                <Icon icon="lucide:shield-check" className="text-9xl" />
              </div>
              <div className="relative z-10 space-y-4">
                <div className="flex items-center gap-2">
                  <Icon icon="lucide:shield-check" className="text-2xl" />
                  <span className="font-extrabold text-sm uppercase tracking-wider">CTI Verified Sell</span>
                </div>
                <p className="text-xs text-primary-100 leading-relaxed font-semibold">
                  Get paid instantly at your doorstep. We guarantee 100% data security and professional device assessment through the CTI platform.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
