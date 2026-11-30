"use client";

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'react-toastify';
import axiosInstance from '@/config/axiosInstance';
import { useRouter } from '@/i18n/navigation';
import { readSellInfo, writeSellInfo, syncSellInfo, getSellMedia } from '@/helper/sellDevice';
import { sellStepPath, unfinishedStep } from '@/helper/sellSteps';

/**
 * Loads one step (4-6) of the sell flow: what is configured for the model, and the customer's choices
 * so far. A step opened before the earlier ones are done sends the customer to the unfinished one.
 */
export default function useSellStep(step) {
  const params = useParams();
  const { categorySlug, brandSlug, modelSlug } = params;
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const [data, setData] = useState(null); // { config, info }
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!brandSlug || !modelSlug) return;
    const slugs = { categorySlug, brandSlug, modelSlug };
    // replace: the browser's back button must not return to a step that cannot be opened
    const goTo = (target) => routerRef.current.replace(sellStepPath(target, slugs));
    if (!readSellInfo(brandSlug, modelSlug)) { goTo(3); return; }

    let active = true;
    axiosInstance.get(`/public/sell-device/config/${brandSlug}/${modelSlug}`)
      .then((res) => {
        if (!active) return;
        const config = res.data.data;
        const info = syncSellInfo(config, slugs);
        const unfinished = unfinishedStep(step, config, info, getSellMedia(brandSlug, modelSlug));
        if (unfinished) {
          toast.info(unfinished.message, { toastId: 'sell-step' });
          goTo(unfinished.step);
          return;
        }
        setData({ config, info });
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        toast.error(err.response?.data?.message || 'Failed to load this step.', { toastId: 'sell-step' });
        setFailed(true);
      });
    return () => { active = false; };
  }, [categorySlug, brandSlug, modelSlug, step, attempt]);

  const updateInfo = (info) => {
    writeSellInfo(info);
    setData((current) => ({ ...current, info }));
  };

  return {
    config: data?.config || null,
    info: data?.info || null,
    updateInfo,
    failed,
    retry: () => { setFailed(false); setAttempt((n) => n + 1); },
  };
}
