import {
  Clock,
  Database,
  Disc3,
  Flame,
  HardDrive,
  Headphones,
  ListMusic,
  Mic,
  Mic2,
  Music,
  Music2,
  Play,
  QrCode,
  Radio,
  Search,
  Server,
  Settings,
  SlidersHorizontal,
  Star,
  Tv,
  Users,
  Volume2,
  Wifi,
  type LucideProps,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import type { IconGlyphKey } from '../types';

export const ICON_COMPONENT_MAP: Record<IconGlyphKey, ComponentType<LucideProps>> = {
  mic: Mic,
  mic2: Mic2,
  music: Music,
  music2: Music2,
  disc: Disc3,
  radio: Radio,
  tv: Tv,
  play: Play,
  youtube: Play,
  server: Server,
  database: Database,
  harddrive: HardDrive,
  qr: QrCode,
  listmusic: ListMusic,
  clock: Clock,
  star: Star,
  users: Users,
  settings: Settings,
  search: Search,
  flame: Flame,
  sparkles: SlidersHorizontal,
  headphones: Headphones,
  volume: Volume2,
  wifi: Wifi,
};

interface IconGlyphProps {
  glyph: IconGlyphKey;
  customImageUrl?: string | null;
  color?: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
  alt?: string;
}

export function IconGlyph({
  glyph,
  customImageUrl,
  color = '#F8FAFC',
  size = 24,
  strokeWidth = 1.9,
  className = '',
  alt = 'Icon tùy chỉnh',
}: IconGlyphProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (customImageUrl && !imgFailed) {
    return (
      <img
        src={customImageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-cover rounded-md shrink-0 ${className}`}
      />
    );
  }

  const Component = ICON_COMPONENT_MAP[glyph] ?? Mic2;
  return (
    <Component
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
