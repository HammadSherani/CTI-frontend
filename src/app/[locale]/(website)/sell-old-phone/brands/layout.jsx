"use client";

import { useEffect } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { Icon } from '@iconify/react';

// These screens were replaced by /sell-devices; an old link opens the same step there.
export default function OldSellPhoneRedirect() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    router.replace(pathname.replace('/sell-old-phone', '/sell-devices/phone'));
  }, [pathname, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Icon icon="mdi:loading" className="w-8 h-8 text-primary-600 animate-spin" />
    </div>
  );
}
