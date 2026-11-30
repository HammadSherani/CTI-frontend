"use client";

import React from 'react';
import { Icon } from '@iconify/react';

/** Shown while a sell step loads, or with "Try Again" when it could not be loaded. */
export default function SellStepStatus({ failed, retry }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 px-4 text-center">
      {failed ? (
        <>
          <p className="text-gray-700 font-semibold">This step could not be loaded.</p>
          <button
            type="button"
            onClick={retry}
            className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl transition-colors"
          >
            Try Again
          </button>
        </>
      ) : (
        <Icon icon="mdi:loading" className="w-8 h-8 text-primary-600 animate-spin" />
      )}
    </div>
  );
}
