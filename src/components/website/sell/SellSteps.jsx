"use client";

import React from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { SELL_STEPS, sellStepPath } from '@/helper/sellSteps';

/**
 * The step bar of the sell flow. Finished steps can be opened again; later ones cannot. After the
 * request is sent (step 7) nothing is clickable.
 */
export default function SellSteps({ current, disabled = false }) {
  const router = useRouter();
  const params = useParams();

  return (
    <div className="max-w-4xl mx-auto mb-12">
      <div className="flex items-center justify-between text-xs font-bold text-gray-400 uppercase tracking-wider overflow-x-auto py-2">
        {SELL_STEPS.map((name, index) => {
          const step = index + 1;
          const done = step < current;
          const active = step === current;
          const open = done && current < SELL_STEPS.length && !disabled;
          return (
            <React.Fragment key={name}>
              <button
                type="button"
                disabled={!open}
                aria-current={active ? 'step' : undefined}
                onClick={() => router.push(sellStepPath(step, params))}
                className={`flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active ? 'text-primary-600' : done ? 'text-primary-500' : 'text-gray-400'
                } ${open ? 'cursor-pointer hover:text-primary-600' : 'cursor-default'}`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                  active ? 'bg-primary-600 text-white' : done ? 'bg-primary-100 text-primary-600' : 'bg-gray-200 text-gray-500'
                }`}>
                  {done ? '✓' : step}
                </span>
                {name}
              </button>
              {step < SELL_STEPS.length && (
                <div className={`h-[2px] flex-1 min-w-[20px] mx-2 transition-colors ${done ? 'bg-primary-600' : 'bg-gray-200'}`}></div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
