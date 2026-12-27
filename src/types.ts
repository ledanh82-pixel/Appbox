export type SourceType = 'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD';

export type YoutubeCategory = 'KARAOKE' | 'SINGER_MV';

export type SourcePriority = 'SERVER_FIRST' | 'YOUTUBE_FIRST' | 'HYBRID';

export type VocalMode = 'DUAL_TRACK' | 'LR_CHANNEL' | 'BEAT_ONLY';

export type VoiceTone = 'NAM' | 'NU' | 'SONG_CA';

export type IconGlyphKey =
  | 'mic'
  | 'mic2'
  | 'music'
  | 'music2'
  | 'disc'
  | 'radio'
  | 'tv'
  | 'play'
  | 'youtube'
  | 'server'
  | 'database'
  | 'harddrive'
  | 'qr'
  | 'listmusic'
  | 'clock'
  | 'star'
  | 'users'
  | 'settings'
  | 'search'
  | 'flame'
  | 'sparkles'
  | 'headphones'
  | 'volume'
  | 'wifi';

export type TileAction =
  | 'OPEN_SERVER'
  | 'OPEN_YOUTUBE'
  | 'OPEN_LATEST'
  | 'OPEN_QR'
  | 'OPEN_QUEUE'
  | 'OPEN_SINGERS'
  | 'OPEN_HOT'
  | 'OPEN_SETTINGS';

export interface AppIconConfig {
  appName: string;
  tagline: string;
  glyph: IconGlyphKey;
  customImageUrl: string | null;
  bgStart: string;
  bgEnd: string;
  useGradient: boolean;
  iconColor: string;
  borderRadius: number; // 0 to 28 (%)
  iconScale: number; // 40 to 80 (%)
  bannerSubtitle: string;
  bannerBgImage: string | null;
  showTextOnBanner: boolean;
}

export interface HomeTileConfig {
  id: string;
  label: string;
  subtitle: string;
  glyph: IconGlyphKey;
  customImageUrl: string | null;
  bgColor: string;
  iconColor: string;
  visible: boolean;
  action: TileAction;
}

export interface DemoSettings {
  wallpaperId: string;
  customWallpaperUrl: string | null;
  scrimOpacity: number; // 30 to 90 (%)
  accentColor: string;
  showClock: boolean;
  use24hClock: boolean;
  showQrOnHome: boolean;
  qrServerUrl: string;
  serverBaseUrl: string;
  serverConnected: boolean;
  youtubeMode: 'EMBED_IFRAME' | 'FALLBACK_SEARCH';
  youtubeApiLabel: string;
  sourcePriority: SourcePriority;
  lastSyncDate: string;
  defaultVocalOn: boolean;
  autoSkipOnError: boolean;
  keepScreenOn: boolean;
  tileColumns: 3 | 4;
  showSourceBadgeOnSongs: boolean;
  dpadFocusScale: boolean;
}

export interface DemoSong {
  id: string;
  code: string;
  title: string;
  singer: string;
  author: string;
  tone: VoiceTone;
  sourceType: SourceType;
  mediaUrl: string;
  youtubeId: string;
  youtubeCategory?: YoutubeCategory;
  fallbackMediaUrl?: string;
  vocalMode: VocalMode;
  durationSec: number;
  updatedAt: string; // YYYY-MM-DD
  playCount: number;
  lyricsSample?: string[];
}

export interface AppStudioState {
  appIcon: AppIconConfig;
  tiles: HomeTileConfig[];
  settings: DemoSettings;
  songs: DemoSong[];
}

export type StudioTab = 'preview' | 'icons' | 'settings' | 'catalog';

export type TVScreenMode = 'boot' | 'home' | 'player';

export type BuiltInEffectId =
  | 'none'
  | 'petals'
  | 'hearts'
  | 'fireworks'
  | 'snow'
  | 'confetti'
  | 'bokeh'
  | 'music-notes'
  | 'sparkles';

export type EffectBlendMode = 'normal' | 'screen';

export interface KaraokeEffectItem {
  id: string;
  name: string;
  kind: 'builtin' | 'video' | 'image';
  builtinId?: BuiltInEffectId;
  mediaUrl?: string;
  blendMode?: EffectBlendMode;
  accentColor: string;
  isCustom?: boolean;
}

export interface CustomStageMedia {
  kind: 'video' | 'image';
  mediaUrl: string;
  name: string;
  isStoredLocal?: boolean;
}

export interface TvBannerItem {
  id: string;
  title: string;
  mediaUrl: string;
  isStoredLocal?: boolean;
  addedAt: string;
}

export type AppKeyboardType = 'android' | 'gboard';
export type TouchOrientation = 'landscape' | 'portrait';
export type LinkMode = 'wifi_lan_hotspot' | 'hotspot' | 'network_ip';
export type WifiHotspotMode = 'auto' | 'always_on' | 'manual';

export interface InAppGeneralSettings {
  keyboardType: AppKeyboardType;
  touchOrientation: TouchOrientation;
  autoStartOnBoot: boolean;
  bootDelaySec: number; // 0 to 50
  defaultVolume: number; // 0 to 15
  maxVolume: number; // 10 to 15
  roomControlIp: string;
  requirePasscode: boolean;
  linkMode: LinkMode;
  wifiHotspotMode: WifiHotspotMode;
  wifiPassword: string;
}
