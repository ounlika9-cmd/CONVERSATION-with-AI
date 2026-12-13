import React from 'react';

interface AudioWaveProps {
  active: boolean;
  colorClass?: string;
  size?: 'sm' | 'md';
}

export const AudioWave: React.FC<AudioWaveProps> = ({
  active,
  colorClass = 'bg-indigo-500',
  size = 'md',
}) => {
  const heightClass = size === 'sm' ? 'h-3.5' : 'h-5';
  const widthClass = size === 'sm' ? 'w-0.5' : 'w-1';

  return (
    <div className={`inline-flex items-center gap-0.5 ${heightClass}`} aria-hidden="true">
      <span
        className={`${widthClass} h-full rounded-full ${colorClass} transition-all ${
          active ? 'animate-wave' : 'scale-y-30 opacity-40'
        }`}
      />
      <span
        className={`${widthClass} h-full rounded-full ${colorClass} transition-all ${
          active ? 'animate-wave-delay-1' : 'scale-y-50 opacity-40'
        }`}
      />
      <span
        className={`${widthClass} h-full rounded-full ${colorClass} transition-all ${
          active ? 'animate-wave-delay-2' : 'scale-y-30 opacity-40'
        }`}
      />
      <span
        className={`${widthClass} h-full rounded-full ${colorClass} transition-all ${
          active ? 'animate-wave-delay-3' : 'scale-y-40 opacity-40'
        }`}
      />
    </div>
  );
};
