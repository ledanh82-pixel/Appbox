import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AppIconConfig, AppStudioState } from '../types';
import { ICON_COMPONENT_MAP } from '../components/IconGlyph';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function renderGlyphImage(
  config: AppIconConfig,
  pixelSize: number
): Promise<HTMLImageElement> {
  if (config.customImageUrl) {
    return loadImage(config.customImageUrl);
  }
  const IconComp = ICON_COMPONENT_MAP[config.glyph];
  const markup = renderToStaticMarkup(
    createElement(IconComp, {
      size: pixelSize,
      color: config.iconColor,
      strokeWidth: 1.9,
      xmlns: 'http://www.w3.org/2000/svg',
    })
  );
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function exportLauncherIconPng(config: AppIconConfig): Promise<void> {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const radius = (size * config.borderRadius) / 100;
  ctx.save();
  drawRoundedRect(ctx, 0, 0, size, size, radius);
  ctx.clip();

  if (config.useGradient) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, config.bgStart);
    grad.addColorStop(1, config.bgEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = config.bgStart;
  }
  ctx.fillRect(0, 0, size, size);

  const glyphSize = Math.round((size * config.iconScale) / 100);
  const offset = (size - glyphSize) / 2;
  const img = await renderGlyphImage(config, glyphSize);
  ctx.drawImage(img, offset, offset, glyphSize, glyphSize);
  ctx.restore();

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, 'ic_launcher_karaoke_512.png');
  }, 'image/png');
}

export async function exportLeanbackBannerPng(config: AppIconConfig): Promise<void> {
  const width = 640; // 2x crisp export for Android TV 320x180 banner (xhdpi)
  const height = 360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, config.bgStart);
  grad.addColorStop(1, config.useGradient ? config.bgEnd : config.bgStart);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (config.bannerBgImage) {
    try {
      const bg = await loadImage(config.bannerBgImage);
      ctx.save();
      ctx.globalAlpha = 0.52;
      const ratio = Math.max(width / bg.width, height / bg.height);
      const dw = bg.width * ratio;
      const dh = bg.height * ratio;
      ctx.drawImage(bg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      // Fallback to gradient fill cleanly
    }
  }

  const scrim = ctx.createLinearGradient(0, 0, width, 0);
  scrim.addColorStop(0, 'rgba(8,10,14,0.92)');
  scrim.addColorStop(0.6, 'rgba(8,10,14,0.62)');
  scrim.addColorStop(1, 'rgba(8,10,14,0.28)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Draw miniature launcher icon
  const iconBox = 128;
  const ix = 48;
  const iy = (height - iconBox) / 2;
  ctx.save();
  drawRoundedRect(ctx, ix, iy, iconBox, iconBox, (iconBox * config.borderRadius) / 100);
  ctx.clip();
  const iconGrad = ctx.createLinearGradient(ix, iy, ix + iconBox, iy + iconBox);
  iconGrad.addColorStop(0, config.bgStart);
  iconGrad.addColorStop(1, config.useGradient ? config.bgEnd : config.bgStart);
  ctx.fillStyle = iconGrad;
  ctx.fillRect(ix, iy, iconBox, iconBox);
  const gSize = Math.round((iconBox * config.iconScale) / 100);
  const glyphImg = await renderGlyphImage(config, gSize);
  ctx.drawImage(
    glyphImg,
    ix + (iconBox - gSize) / 2,
    iy + (iconBox - gSize) / 2,
    gSize,
    gSize
  );
  ctx.restore();

  if (config.showTextOnBanner) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.appName || 'KBox Karaoke', ix + iconBox + 34, height / 2 - 18, 390);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      config.bannerSubtitle || config.tagline || '',
      ix + iconBox + 34,
      height / 2 + 24,
      390
    );
  }

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, 'tv_banner_320x180_2x.png');
  }, 'image/png');
}

export function exportConfigJson(state: AppStudioState): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    appIcon: state.appIcon,
    tiles: state.tiles,
    settings: state.settings,
    songCount: state.songs.length,
    songs: state.songs,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  downloadBlob(blob, 'karaoke_box_config.json');
}

export function buildAndroidManifestSnippet(config: AppIconConfig, keepScreenOn: boolean): string {
  return `<!-- AndroidManifest.xml (Android TV / Box) -->
<application
    android:label="${config.appName}"
    android:icon="@mipmap/ic_launcher_karaoke"
    android:banner="@drawable/tv_banner">

    <activity
        android:name=".MainActivity"
        android:screenOrientation="landscape"${keepScreenOn ? '\n        android:keepScreenOn="true"' : ''}
        android:exported="true">
        <intent-filter>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
        </intent-filter>
    </activity>
</application>`;
}

export function buildExoPlayerGradleSnippet(): string {
  return `// build.gradle.kts (Module :app)
dependencies {
    val media3Version = "1.5.1"
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-exoplayer-hls:$media3Version")
    implementation("androidx.media3:media3-ui:$media3Version")
}`;
}

export function buildExoPlayerKotlinSnippet(): string {
  return `// KaraokePlayerManager.kt — Phát sạch 100%, không logo / quảng cáo / phụ đề
import android.content.Context
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector

class KaraokePlayerManager(context: Context) {
    private val trackSelector = DefaultTrackSelector(context).apply {
        parameters = buildUponParameters()
            // Tắt hoàn toàn phụ đề / lyric CC tự động ([âm nhạc])
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
            .build()
    }

    val player: ExoPlayer = ExoPlayer.Builder(context)
        .setTrackSelector(trackSelector)
        .build()

    // Phát file MP4/MKV/HLS từ Server hoặc link luồng đã tách từ YouTube
    fun playStream(streamUrl: String, startPositionMs: Long = 0L) {
        val mediaItem = MediaItem.fromUri(streamUrl)
        player.setMediaItem(mediaItem, startPositionMs)
        player.prepare()
        player.playWhenReady = true
    }

    // Chuyển kênh âm thanh: Track 1 (Beat Karaoke) <-> Track 2 (Có lời ca sĩ)
    fun setVocalTrack(vocalOn: Boolean) {
        val audioGroups = player.currentTracks.groups
            .filter { it.type == C.TRACK_TYPE_AUDIO }
        val targetIndex = if (vocalOn) 1 else 0
        val group = audioGroups.getOrNull(targetIndex)
            ?: audioGroups.firstOrNull()
            ?: return
        val params = trackSelector.buildUponParameters()
            .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, 0))
            .build()
        trackSelector.parameters = params
    }

    fun togglePlayPause() {
        if (player.isPlaying) player.pause() else player.play()
    }

    fun replay() {
        player.seekTo(0L)
        player.play()
    }

    fun seekToMs(ms: Long) = player.seekTo(ms.coerceAtLeast(0L))
    fun setVolumePercent(pct: Int) { player.volume = (pct.coerceIn(0, 100)) / 100f }
    fun release() = player.release()
}`;
}

export function buildYoutubeResolverSnippet(serverBaseUrl: string): string {
  const cleanUrl = (serverBaseUrl || 'http://192.168.1.10:3000').replace(/\/+$/, '');
  return `// server-yt-resolver.mjs — Tách luồng video YouTube cho ExoPlayer
// Cần cài yt-dlp trên Server/VPS của bạn: https://github.com/yt-dlp/yt-dlp
import { execFile } from 'node:child_process';
import express from 'express';

const app = express();
const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

// Gọi từ app Android Box: GET ${cleanUrl}/api/yt-stream?id=<YOUTUBE_ID>
app.get('/api/yt-stream', (req, res) => {
  const id = String(req.query.id || '').trim();
  if (!YT_ID_RE.test(id)) {
    return res.status(400).json({ error: 'Mã YouTube không hợp lệ' });
  }
  const url = \`https://www.youtube.com/watch?v=\${id}\`;
  execFile(
    'yt-dlp',
    ['-g', '--no-playlist', '-f', 'best[ext=mp4]/best', url],
    { timeout: 15000 },
    (err, stdout) => {
      if (err || !stdout.trim()) {
        return res.status(502).json({ error: 'Không lấy được luồng phát' });
      }
      res.json({ streamUrl: stdout.trim().split('\\n')[0] });
    }
  );
});

app.listen(3000, () => console.log('Resolver sẵn sàng trên cổng 3000'));`;
}
