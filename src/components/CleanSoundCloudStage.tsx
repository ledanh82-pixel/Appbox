import { Disc3, Music2 } from 'lucide-react';
import { useState } from 'react';

interface CleanSoundCloudStageProps {
  title: string;
  singer: string;
  artworkUrl?: string;
  fallbackBackdropUrl?: string;
  accentColor?: string;
  isPlaying: boolean;
  compact?: boolean;
}

const BAR_DELAYS = ['0ms', '140ms', '280ms', '80ms', '220ms', '340ms', '120ms'];
const BAR_HEIGHTS = ['55%', '90%', '65%', '100%', '72%', '85%', '50%'];

/**
 * Clean 16:9 SoundCloud playback stage used identically in mini preview,
 * fullscreen, and HDMI TV Out — zero heart, like, share, follow, or widget chrome.
 */
export function CleanSoundCloudStage({
  title,
  singer,
  artworkUrl,
  fallbackBackdropUrl,
  accentColor = '#F97316',
  isPlaying,
  compact = false,
}: CleanSoundCloudStageProps) {
  const [imgErr, setImgErr] = useState(false);
  const coverSrc = !imgErr && artworkUrl?.trim() ? artworkUrl.trim() : '';
  const bgSrc = coverSrc || fallbackBackdropUrl?.trim() || '';

  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0A0C10]">
      {/* Blurred full-bleed ambient artwork background */}
      {bgSrc ? (
        <img
          src={bgSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => {
            if (coverSrc) setImgErr(true);
          }}
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-xl"
        />
      ) : (
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${accentColor}55, #090B0F 70%)`,
          }}
        />
      )}

      {/* Subtle vignette so foreground text stays crisp on any artwork */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/35" />

      {/* Centered clean artwork + title + equalizer */}
      <div
        className={`relative z-[2] flex h-full w-full items-center justify-center ${
          compact ? 'gap-3 px-4 py-3' : 'flex-col gap-3 px-6 py-5 text-center'
        }`}
      >
        <div
          className={`relative shrink-0 overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15 bg-black/50 ${
            compact ? 'h-16 w-16 sm:h-20 sm:w-20' : 'h-24 w-24 sm:h-32 sm:w-32'
          }`}
        >
          {coverSrc ? (
            <img
              src={coverSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${accentColor}40, #111318)`,
              }}
            >
              {isPlaying ? (
                <Disc3
                  size={compact ? 28 : 44}
                  className="animate-spin text-white/85"
                  style={{ animationDuration: '6s' }}
                />
              ) : (
                <Music2 size={compact ? 26 : 40} className="text-white/75" />
              )}
            </div>
          )}
        </div>

        <div
          className={`min-w-0 flex flex-col ${
            compact ? 'flex-1 items-start text-left gap-1' : 'max-w-[85%] items-center gap-1.5'
          }`}
        >
          <div
            className={`font-display font-bold leading-snug text-white line-clamp-2 drop-shadow ${
              compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
            }`}
          >
            {title}
          </div>
          <div
            className={`truncate text-slate-300/90 ${
              compact ? 'text-[10px] sm:text-xs max-w-full' : 'text-xs sm:text-sm max-w-full'
            }`}
          >
            {singer}
          </div>

          {/* Subtle clean audio spectrum bars */}
          <div
            className={`flex items-end gap-1 ${compact ? 'h-3.5 mt-0.5' : 'h-5 mt-1'}`}
            aria-hidden="true"
          >
            {BAR_DELAYS.map((delay, idx) => (
              <span
                key={delay}
                className={`w-1 rounded-full ${isPlaying ? 'animate-kbox-eq' : 'opacity-40'}`}
                style={{
                  backgroundColor: accentColor,
                  height: isPlaying ? BAR_HEIGHTS[idx] : '25%',
                  animationDelay: delay,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
