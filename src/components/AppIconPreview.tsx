import { useState } from 'react';
import type { AppIconConfig } from '../types';
import { IconGlyph } from './IconGlyph';

interface SquareIconProps {
  config: AppIconConfig;
  size?: number;
  className?: string;
}

export function SquareAppIcon({ config, size = 64, className = '' }: SquareIconProps) {
  const background = config.useGradient
    ? `linear-gradient(140deg, ${config.bgStart} 0%, ${config.bgEnd} 100%)`
    : config.bgStart;

  const glyphSize = Math.round((size * config.iconScale) / 100);
  const radiusPx = Math.round((size * config.borderRadius) / 100);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radiusPx,
        background,
      }}
      className={`flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-inset ring-white/15 shadow-lg ${className}`}
    >
      <IconGlyph
        glyph={config.glyph}
        customImageUrl={config.customImageUrl}
        color={config.iconColor}
        size={glyphSize}
        strokeWidth={1.9}
        alt={config.appName}
      />
    </div>
  );
}

interface BannerProps {
  config: AppIconConfig;
  className?: string;
  focused?: boolean;
  accentColor?: string;
}

export function LeanbackBanner({
  config,
  className = '',
  focused = false,
  accentColor = '#D97706',
}: BannerProps) {
  const [bgError, setBgError] = useState(false);

  const fallbackGradient = config.useGradient
    ? `linear-gradient(135deg, ${config.bgStart} 0%, ${config.bgEnd} 100%)`
    : config.bgStart;

  return (
    <div
      style={{
        background: fallbackGradient,
        boxShadow: focused ? `0 0 0 2.5px ${accentColor}, 0 12px 28px rgba(0,0,0,0.55)` : undefined,
      }}
      className={`relative aspect-video overflow-hidden rounded-xl border border-white/10 transition-transform duration-150 ${
        focused ? 'scale-[1.03]' : ''
      } ${className}`}
    >
      {config.bannerBgImage && !bgError && (
        <img
          src={config.bannerBgImage}
          alt={config.appName}
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(95deg, rgba(8,10,14,0.92) 0%, rgba(8,10,14,0.62) 55%, rgba(8,10,14,0.28) 100%)`,
        }}
      />
      <div className="relative flex h-full w-full items-center gap-3.5 px-4">
        <SquareAppIcon config={config} size={46} />
        {config.showTextOnBanner && (
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-sm font-bold tracking-tight text-white">
              {config.appName || 'KBox Karaoke'}
            </div>
            <div className="truncate text-[11px] text-slate-300">
              {config.bannerSubtitle || config.tagline}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
