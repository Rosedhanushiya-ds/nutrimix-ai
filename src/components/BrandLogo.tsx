import React, { useState } from 'react';
import { Sprout } from 'lucide-react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'h-10 w-auto' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
        <Sprout className="w-5 h-5 text-emerald-700" />
        <span className="font-display font-bold text-lg text-slate-900 tracking-tight">
          NutriMix
        </span>
      </span>
    );
  }

  return (
    <img
      src="/assets/aistudio/nutrimix_logo_d083b70f.png"
      alt="NutriMix — Right Mix. Right Nutrition. Right Growth."
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
};
