import { Delete, RotateCcw, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

export type HandwritingScript = 'zh' | 'ja' | 'ko' | 'vi' | 'en';

interface ScriptOption {
  id: HandwritingScript;
  label: string;
  itc: string;
}

const SCRIPT_OPTIONS: ScriptOption[] = [
  { id: 'zh', label: 'Hoa', itc: 'zh-t-i0-handwrit' },
  { id: 'ja', label: 'Nhật', itc: 'ja-t-i0-handwrit' },
  { id: 'ko', label: 'Hàn', itc: 'ko-t-i0-handwrit' },
  { id: 'vi', label: 'Việt', itc: 'vi-t-i0-handwrit' },
  { id: 'en', label: 'Anh', itc: 'en-t-i0-handwrit' },
];

const LOCAL_FALLBACK_BY_SCRIPT: Record<HandwritingScript, string[]> = {
  zh: ['一', '二', '三', '人', '大', '小', '中', '我', '你', '爱', '歌', '情', '心', '梦', '夜', '风'],
  ja: ['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ', '愛', '歌', '夢', '心', '夜', '花'],
  ko: ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', '사', '랑', '노', '래', '마', '음', '밤'],
  vi: ['a', 'ă', 'â', 'đ', 'e', 'ê', 'o', 'ô', 'ơ', 'u', 'ư', 'y', 'n', 't', 'h', 'm'],
  en: ['A', 'B', 'C', 'D', 'E', 'H', 'I', 'K', 'L', 'M', 'N', 'O', 'R', 'S', 'T', 'V'],
};

type StrokeTrace = [number[], number[], number[]];

interface HandwritingPadProps {
  accentColor: string;
  embedded?: boolean;
  initialScript?: HandwritingScript;
  onSelectChar: (text: string) => void;
  onBackspace: () => void;
}

export function HandwritingPad({
  accentColor,
  embedded = false,
  initialScript = 'zh',
  onSelectChar,
  onBackspace,
}: HandwritingPadProps) {
  const [script, setScript] = useState<HandwritingScript>(initialScript);
  const [candidates, setCandidates] = useState<string[]>(
    LOCAL_FALLBACK_BY_SCRIPT[initialScript]
  );
  const [loading, setLoading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<StrokeTrace[]>([]);
  const activeStrokeRef = useRef<StrokeTrace | null>(null);
  const drawingRef = useRef(false);
  const startTimeRef = useRef(0);
  const recognizeTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle crosshair guide lines
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.restore();

    // Draw recorded strokes
    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = embedded ? 3 : 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [xs, ys] of allStrokes) {
      if (xs.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      if (xs.length === 1) {
        ctx.lineTo(xs[0] + 0.5, ys[0] + 0.5);
      } else {
        for (let i = 1; i < xs.length; i++) {
          ctx.lineTo(xs[i], ys[i]);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }, [embedded]);

  // Keep canvas resolution crisp on mount and resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = Math.round(rect.width);
        canvas.height = Math.round(rect.height);
        redraw();
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [redraw]);

  // Update fallback candidates when script changes
  useEffect(() => {
    if (strokesRef.current.length === 0) {
      setCandidates(LOCAL_FALLBACK_BY_SCRIPT[script]);
    }
  }, [script]);

  const recognize = useCallback(
    (targetScript: HandwritingScript) => {
      const strokes = strokesRef.current;
      if (strokes.length === 0) {
        setCandidates(LOCAL_FALLBACK_BY_SCRIPT[targetScript]);
        setLoading(false);
        return;
      }

      const canvas = canvasRef.current;
      const width = canvas?.width || 400;
      const height = canvas?.height || 140;
      const itc =
        SCRIPT_OPTIONS.find((opt) => opt.id === targetScript)?.itc ??
        'zh-t-i0-handwrit';

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 3000);
      setLoading(true);

      fetch(`https://inputtools.google.com/request?itc=${itc}&app=demopage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          options: 'enable_pre_space',
          requests: [
            {
              writing_guide: {
                writing_area_width: width,
                writing_area_height: height,
              },
              ink: strokes,
              language: targetScript,
            },
          ],
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (
            Array.isArray(data) &&
            data[0] === 'SUCCESS' &&
            Array.isArray(data[1]?.[0]?.[1])
          ) {
            const list = data[1][0][1].filter(
              (item: unknown): item is string => typeof item === 'string' && item.length > 0
            );
            if (list.length > 0) {
              setCandidates(list.slice(0, 12));
              return;
            }
          }
          setCandidates(LOCAL_FALLBACK_BY_SCRIPT[targetScript]);
        })
        .catch(() => {
          setCandidates(LOCAL_FALLBACK_BY_SCRIPT[targetScript]);
        })
        .finally(() => {
          window.clearTimeout(timeoutId);
          setLoading(false);
        });
    },
    []
  );

  const scheduleRecognize = useCallback(
    (targetScript: HandwritingScript) => {
      if (recognizeTimerRef.current) {
        window.clearTimeout(recognizeTimerRef.current);
      }
      recognizeTimerRef.current = window.setTimeout(() => {
        recognize(targetScript);
      }, 280);
    },
    [recognize]
  );

  useEffect(() => {
    return () => {
      if (recognizeTimerRef.current) window.clearTimeout(recognizeTimerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const clearCanvas = useCallback(() => {
    if (recognizeTimerRef.current) window.clearTimeout(recognizeTimerRef.current);
    abortRef.current?.abort();
    strokesRef.current = [];
    activeStrokeRef.current = null;
    drawingRef.current = false;
    setLoading(false);
    setCandidates(LOCAL_FALLBACK_BY_SCRIPT[script]);
    redraw();
  }, [redraw, script]);

  const undoStroke = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    redraw();
    if (strokesRef.current.length === 0) {
      setCandidates(LOCAL_FALLBACK_BY_SCRIPT[script]);
    } else {
      scheduleRecognize(script);
    }
  }, [redraw, scheduleRecognize, script]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0] as const;
    const rect = canvas.getBoundingClientRect();
    return [
      Math.round(e.clientX - rect.left),
      Math.round(e.clientY - rect.top),
    ] as const;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = getPoint(e);
    if (strokesRef.current.length === 0) {
      startTimeRef.current = Date.now();
    }
    const t = Math.max(0, Date.now() - startTimeRef.current);
    drawingRef.current = true;
    activeStrokeRef.current = [[x], [y], [t]];
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const [x, y] = getPoint(e);
    const t = Math.max(0, Date.now() - startTimeRef.current);
    const [xs, ys, ts] = activeStrokeRef.current;
    const lastX = xs[xs.length - 1];
    const lastY = ys[ys.length - 1];
    if (Math.hypot(x - lastX, y - lastY) < 2) return;
    xs.push(x);
    ys.push(y);
    ts.push(t);
    redraw();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    drawingRef.current = false;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    redraw();
    scheduleRecognize(script);
  };

  const keepFocus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  return (
    <div className={`flex flex-col ${embedded ? 'gap-1' : 'gap-1.5'}`}>
      {/* Candidate suggestion row */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {candidates.map((cand, idx) => (
          <button
            key={`${cand}-${idx}`}
            type="button"
            onMouseDown={keepFocus}
            onClick={() => {
              onSelectChar(cand);
              clearCanvas();
            }}
            style={
              idx === 0 && strokesRef.current.length > 0
                ? { backgroundColor: `${accentColor}33`, borderColor: accentColor }
                : undefined
            }
            className={`flex shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#1B202A] font-medium text-white hover:bg-[#2B3343] transition ${
              embedded
                ? 'h-6 min-w-[26px] px-1.5 text-xs'
                : 'h-8 min-w-[36px] px-2 text-base'
            }`}
          >
            {cand}
          </button>
        ))}
        {loading && (
          <span className="px-2 text-[10px] text-slate-400 whitespace-nowrap shrink-0">
            Đang nhận diện…
          </span>
        )}
      </div>

      {/* Drawing canvas + side controls */}
      <div className="flex items-stretch gap-1.5">
        <div className="relative flex-1 min-w-0 overflow-hidden rounded-lg bg-[#080A0F] ring-1 ring-white/15">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`block w-full touch-none cursor-crosshair ${
              embedded ? 'h-[76px] sm:h-[88px]' : 'h-[120px] sm:h-[138px]'
            }`}
          />
          {strokesRef.current.length === 0 && !activeStrokeRef.current && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-slate-500">
              Vẽ chữ {SCRIPT_OPTIONS.find((s) => s.id === script)?.label} vào đây…
            </span>
          )}
        </div>

        {/* Script picker + Canvas actions */}
        <div className={`flex shrink-0 flex-col justify-between gap-1 ${embedded ? 'w-[78px]' : 'w-[96px]'}`}>
          <div className="grid grid-cols-3 gap-0.5">
            {SCRIPT_OPTIONS.map((opt) => {
              const active = opt.id === script;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => {
                    setScript(opt.id);
                    if (strokesRef.current.length > 0) {
                      scheduleRecognize(opt.id);
                    }
                  }}
                  style={active ? { backgroundColor: accentColor, color: '#FFFFFF' } : undefined}
                  className={`rounded text-center font-medium transition ${
                    embedded ? 'py-0.5 text-[9px]' : 'py-1 text-[10px]'
                  } ${
                    active
                      ? ''
                      : 'bg-white/6 text-slate-300 hover:bg-white/14 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={undoStroke}
              title="Hoàn tác nét"
              aria-label="Hoàn tác nét"
              className={`flex items-center justify-center rounded-md bg-[#1B202A] text-slate-200 ring-1 ring-white/10 hover:bg-[#28303E] transition ${
                embedded ? 'h-7' : 'h-9'
              }`}
            >
              <Undo2 size={embedded ? 12 : 14} />
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={clearCanvas}
              title="Xóa nét vẽ"
              aria-label="Xóa nét vẽ"
              className={`flex items-center justify-center rounded-md bg-[#1B202A] text-slate-200 ring-1 ring-white/10 hover:bg-[#28303E] transition ${
                embedded ? 'h-7' : 'h-9'
              }`}
            >
              <RotateCcw size={embedded ? 12 : 14} />
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={onBackspace}
              title="Xóa lùi"
              aria-label="Xóa lùi"
              className={`flex items-center justify-center rounded-md bg-[#1B202A] text-slate-200 ring-1 ring-white/10 hover:bg-[#28303E] transition ${
                embedded ? 'h-7' : 'h-9'
              }`}
            >
              <Delete size={embedded ? 12 : 14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
