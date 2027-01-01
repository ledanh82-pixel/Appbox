import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ImagePlus,
  QrCode,
  Wifi,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  DEFAULT_BOX_PORT,
  parseQrPairingPayload,
  type RemotePairingTarget,
} from '../utils/remoteSync';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onPaired: (target: RemotePairingTarget) => void;
  currentTarget: RemotePairingTarget | null;
  accentColor: string;
  onDisconnect: () => void;
}

export function QrScannerModal({
  open,
  onClose,
  onPaired,
  currentTarget,
  accentColor,
  onDisconnect,
}: QrScannerModalProps) {
  const [tab, setTab] = useState<'scan' | 'manual'>('scan');
  const [cameraActive, setCameraActive] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualHost, setManualHost] = useState(currentTarget?.host ?? '');
  const [manualPort, setManualPort] = useState(
    String(currentTarget?.port ?? DEFAULT_BOX_PORT)
  );
  const [manualPin, setManualPin] = useState(currentTarget?.pin ?? '');
  const [manualError, setManualError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const handleDecodedText = useCallback(
    (raw: string) => {
      const parsed = parseQrPairingPayload(raw);
      if (!parsed) {
        setScanError('Mã QR này không phải mã kết nối của KBOX Karaoke TV.');
        return false;
      }
      stopCamera();
      onPaired(parsed);
      onClose();
      return true;
    },
    [onPaired, onClose, stopCamera]
  );

  const startCamera = useCallback(async () => {
    setScanError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanError(
        'Trình duyệt không hỗ trợ mở camera trực tiếp. Hãy chọn ảnh chụp mã QR hoặc nhập IP LAN.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      setCameraActive(true);

      const tick = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (!v || !c || !streamRef.current) return;
        if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const imgData = ctx.getImageData(0, 0, c.width, c.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              const ok = handleDecodedText(code.data);
              if (ok) return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setScanError(
        'Chưa được cấp quyền Camera. Bạn có thể bấm "Chọn ảnh mã QR" hoặc chuyển sang tab Nhập IP.'
      );
      stopCamera();
    }
  }, [handleDecodedText, stopCamera]);

  useEffect(() => {
    if (!open || tab !== 'scan') {
      stopCamera();
      return;
    }
    return () => {
      stopCamera();
    };
  }, [open, tab, stopCamera]);

  useEffect(() => {
    if (open) {
      setScanError(null);
      setManualError(null);
      setManualHost(currentTarget?.host ?? '');
      setManualPort(String(currentTarget?.port ?? DEFAULT_BOX_PORT));
      setManualPin(currentTarget?.pin ?? '');
    }
  }, [open, currentTarget]);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (!code || !code.data) {
          setScanError('Không đọc được mã QR trong ảnh này. Vui lòng chụp rõ hơn.');
          return;
        }
        handleDecodedText(code.data);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualConnect = () => {
    setManualError(null);
    const cleaned = manualHost.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!cleaned) {
      setManualError('Vui lòng nhập địa chỉ IP LAN của TV Box (ví dụ: 192.168.1.15).');
      return;
    }
    const parsedPort = Number(manualPort.trim()) || DEFAULT_BOX_PORT;
    if (parsedPort <= 0 || parsedPort >= 65536) {
      setManualError('Cổng (Port) không hợp lệ.');
      return;
    }
    const parsed = parseQrPairingPayload(
      cleaned.includes(':') ? cleaned : `${cleaned}:${parsedPort}`
    );
    if (!parsed) {
      setManualError('Định dạng IP chưa đúng. Ví dụ hợp lệ: 192.168.1.15');
      return;
    }
    parsed.pin = manualPin.trim() || undefined;
    onPaired(parsed);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl bg-[#11151B] ring-1 ring-white/15 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <QrCode size={18} style={{ color: accentColor }} />
            <h2 className="font-display text-sm font-bold text-white">
              Kết nối KBOX TV Box
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Active connection summary */}
        {currentTarget && (
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-emerald-500/10 px-4 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-emerald-300">
              <CheckCircle2 size={14} className="shrink-0" />
              <span className="truncate font-semibold">
                {currentTarget.mode === 'box'
                  ? `Đang ghép: ${currentTarget.host}:${currentTarget.port ?? DEFAULT_BOX_PORT}`
                  : `Đang ghép TV mô phỏng (${currentTarget.roomId.slice(-5)})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onDisconnect();
              }}
              className="shrink-0 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-500/30 transition"
            >
              Ngắt
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#0B0E13] p-2">
          <button
            type="button"
            onClick={() => setTab('scan')}
            style={tab === 'scan' ? { backgroundColor: accentColor } : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              tab === 'scan' ? 'text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Camera size={14} />
            <span>Quét mã QR TV</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('manual')}
            style={tab === 'manual' ? { backgroundColor: accentColor } : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              tab === 'manual' ? 'text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Wifi size={14} />
            <span>Nhập IP LAN</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4">
          {tab === 'scan' ? (
            <div className="flex flex-col gap-3">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/15">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas ref={canvasRef} className="hidden" />
                {!cameraActive && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                    <QrCode size={48} className="text-slate-600" />
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Hướng camera vào mã QR ở góc màn hình TV (hoặc trong Cài đặt Box → Hỗ trợ từ xa).
                    </p>
                  </div>
                )}
                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                      className="h-48 w-48 rounded-2xl border-2 border-dashed shadow-[0_0_0_999px_rgba(0,0,0,0.45)]"
                      style={{ borderColor: accentColor }}
                    />
                  </div>
                )}
              </div>

              {scanError && (
                <div className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-500/30">
                  {scanError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white hover:brightness-110 transition"
                  >
                    <Camera size={14} />
                    <span>Bật Camera quét</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-600 transition"
                  >
                    <CameraOff size={14} />
                    <span>Tắt Camera</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/15 transition"
                >
                  <ImagePlus size={14} />
                  <span>Chọn ảnh QR</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onPaired({
                    mode: 'simulator',
                    roomId: 'SIMULATOR',
                  });
                  onClose();
                }}
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-300 ring-1 ring-white/10 hover:bg-white/10 transition"
              >
                Kết nối nhanh TV mô phỏng (cùng trình duyệt)
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-300">
                  Địa chỉ IP LAN của TV Box
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualHost}
                  onChange={(e) => setManualHost(e.target.value)}
                  placeholder="Ví dụ: 192.168.1.15"
                  className="w-full rounded-xl bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Cổng (Port)
                  </label>
                  <input
                    type="number"
                    value={manualPort}
                    onChange={(e) => setManualPort(e.target.value)}
                    placeholder="8765"
                    className="w-full rounded-xl bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Mã PIN (nếu bật)
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={manualPin}
                    onChange={(e) => setManualPin(e.target.value)}
                    placeholder="4 số"
                    className="w-full rounded-xl bg-black/60 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                  />
                </div>
              </div>

              {manualError && (
                <div className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-500/30">
                  {manualError}
                </div>
              )}

              <button
                type="button"
                onClick={handleManualConnect}
                style={{ backgroundColor: accentColor }}
                className="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white hover:brightness-110 transition"
              >
                Kết nối ngay
              </button>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Điện thoại và TV Box cần dùng chung mạng Wi-Fi / LAN. Xem địa chỉ IP LAN ở mục Cài đặt trên TV Box → Thông tin mạng.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
