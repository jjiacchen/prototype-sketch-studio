import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  BEAT_EVERY,
  NOTE_COUNT,
  STEP_COUNT,
  STEP_MS,
  shouldTrigger,
  type Groove,
  type Point,
} from "@/lib/groove";
import { playKick, playNote, unlockAudio } from "@/lib/groove-audio";

const W = 160;
const H = 100;
// Motion is read from a tiny copy of the camera picture; nothing leaves the device.
const SAMPLE_W = 64;
const SAMPLE_H = 40;
const PIXEL_THRESHOLD = 30;
const MOTION_SHARE = 0.012;
const EDGE = 0.15;

export type Player = "a" | "b";
export type Trail = { groove: Groove; player: Player };
type Camera = "idle" | "starting" | "on" | "failed";

const TRAIL_CLASS: Record<Player, string> = {
  a: "stroke-player-a fill-player-a",
  b: "stroke-player-b fill-player-b",
};
const BAR_CLASS: Record<Player, string> = { a: "bg-player-a", b: "bg-player-b" };

function runs(groove: Groove): Point[][] {
  const result: Point[][] = [];
  let current: Point[] = [];
  for (const step of groove) {
    if (step) current.push(step);
    else if (current.length) {
      result.push(current);
      current = [];
    }
  }
  if (current.length) result.push(current);
  return result;
}

function TrailShape({ trail, playStep }: { trail: Trail; playStep: number | null }) {
  const head = playStep !== null ? (trail.groove[playStep] ?? null) : null;
  return (
    <g className={TRAIL_CLASS[trail.player]}>
      {runs(trail.groove).map((run, i) => (
        <polyline
          key={i}
          points={run.map((p) => `${p.x * W},${p.y * H}`).join(" ")}
          fill="none"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.85}
        />
      ))}
      {trail.groove.map((step, i) =>
        step ? <circle key={i} cx={step.x * W} cy={step.y * H} r={1.1} stroke="none" /> : null,
      )}
      {head ? <circle cx={head.x * W} cy={head.y * H} r={4} stroke="none" opacity={0.9} /> : null}
    </g>
  );
}

const stretch = (value: number) => Math.min(1, Math.max(0, (value - EDGE) / (1 - 2 * EDGE)));

type Props = {
  trails: Trail[];
  /** Which player may record right now; null makes the pad display-only. */
  recordAs: Player | null;
  playStep: number | null;
  onRecorded: (groove: Groove) => void;
};

export function GroovePad({ trails, recordAs, playStep, onRecorded }: Props) {
  const pointer = useRef({ down: false, x: 0.5, y: 0.5 });
  const session = useRef<{ start: number; steps: Groove; frame: number } | null>(null);
  const onRecordedRef = useRef(onRecorded);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState<Groove | null>(null);
  const [camera, setCamera] = useState<Camera>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);

  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  useEffect(
    () => () => {
      if (session.current) cancelAnimationFrame(session.current.frame);
      session.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  // Follow the centre of whatever is moving in front of the camera.
  useEffect(() => {
    if (camera !== "on") return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_W;
    canvas.height = SAMPLE_H;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!video || !context) return;
    let previous: Uint8Array | null = null;
    let frame = 0;
    const analyse = () => {
      frame = requestAnimationFrame(analyse);
      if (video.readyState < 2) return;
      context.save();
      context.scale(-1, 1);
      context.drawImage(video, -SAMPLE_W, 0, SAMPLE_W, SAMPLE_H);
      context.restore();
      const pixels = context.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
      const luma = new Uint8Array(SAMPLE_W * SAMPLE_H);
      let moved = 0;
      let sumX = 0;
      let sumY = 0;
      for (let i = 0; i < luma.length; i++) {
        const value =
          ((pixels[i * 4] ?? 0) * 3 + (pixels[i * 4 + 1] ?? 0) * 6 + (pixels[i * 4 + 2] ?? 0)) / 10;
        luma[i] = value;
        if (previous && Math.abs(value - (previous[i] ?? 0)) > PIXEL_THRESHOLD) {
          moved++;
          sumX += i % SAMPLE_W;
          sumY += Math.floor(i / SAMPLE_W);
        }
      }
      previous = luma;
      const p = pointer.current;
      if (moved / luma.length > MOTION_SHARE) {
        const targetX = stretch(sumX / moved / SAMPLE_W);
        const targetY = stretch(sumY / moved / SAMPLE_H);
        p.x = p.down ? p.x + (targetX - p.x) * 0.5 : targetX;
        p.y = p.down ? p.y + (targetY - p.y) * 0.5 : targetY;
        p.down = true;
        setCursor({ x: p.x, y: p.y });
      } else {
        p.down = false;
        setCursor(null);
      }
    };
    frame = requestAnimationFrame(analyse);
    return () => cancelAnimationFrame(frame);
  }, [camera]);

  const tick = useCallback(() => {
    const current = session.current;
    if (!current) return;
    const due = Math.min(STEP_COUNT, Math.floor((performance.now() - current.start) / STEP_MS) + 1);
    let changed = false;
    while (current.steps.length < due) {
      const index = current.steps.length;
      const p = pointer.current;
      const step = p.down ? { x: p.x, y: p.y } : null;
      current.steps.push(step);
      if (index % BEAT_EVERY === 0) playKick();
      if (step && shouldTrigger(current.steps, index)) playNote(step);
      changed = true;
    }
    if (changed) setLive([...current.steps]);
    if (current.steps.length >= STEP_COUNT) {
      session.current = null;
      setLive(null);
      onRecordedRef.current(current.steps);
      return;
    }
    current.frame = requestAnimationFrame(tick);
  }, []);

  const startSession = useCallback(() => {
    if (session.current) return;
    session.current = { start: performance.now(), steps: [], frame: 0 };
    tick();
  }, [tick]);

  const startCamera = async () => {
    unlockAudio();
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 400 },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setCamera("on");
    } catch {
      setCamera("failed");
    }
  };

  useEffect(() => {
    if (countdown === null) return;
    const timer = setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(null);
        startSession();
      } else setCountdown(countdown - 1);
    }, 700);
    return () => clearTimeout(timer);
  }, [countdown, startSession]);

  const track = (event: PointerEvent<HTMLDivElement>) => {
    if (camera !== "failed") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    pointer.current.y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  };

  const handleDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!recordAs || camera !== "failed") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    track(event);
    pointer.current.down = true;
    unlockAudio();
    startSession();
  };

  const handleUp = () => {
    if (camera === "failed") pointer.current.down = false;
  };

  const recording = live !== null;
  const shown: Trail[] = recording && recordAs ? [{ groove: live, player: recordAs }] : trails;
  const ready = recordAs !== null && !recording && countdown === null;
  const showVideo = recordAs !== null && camera === "on";

  return (
    <div className="space-y-2">
      <div
        data-testid="groove-pad"
        onPointerDown={handleDown}
        onPointerMove={track}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className={`relative aspect-[16/10] w-full touch-none overflow-hidden rounded-2xl border bg-pad select-none ${
          recordAs && camera === "failed" ? "cursor-crosshair" : ""
        }`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          className={`absolute inset-0 h-full w-full -scale-x-100 object-fill opacity-35 ${
            showVideo ? "" : "hidden"
          }`}
        />
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          {Array.from({ length: NOTE_COUNT - 1 }, (_, i) => (
            <line
              key={i}
              x1={((i + 1) * W) / NOTE_COUNT}
              x2={((i + 1) * W) / NOTE_COUNT}
              y1={0}
              y2={H}
              className="stroke-border"
              strokeWidth={0.3}
            />
          ))}
          {shown.map((trail) => (
            <TrailShape key={trail.player} trail={trail} playStep={recording ? null : playStep} />
          ))}
          {showVideo && cursor && recordAs ? (
            <circle
              cx={cursor.x * W}
              cy={cursor.y * H}
              r={3.5}
              fill="none"
              strokeWidth={1}
              className={recordAs === "a" ? "stroke-player-a" : "stroke-player-b"}
            />
          ) : null}
        </svg>

        {ready && camera === "idle" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Button size="lg" onClick={startCamera}>
              开启摄像头
            </Button>
            <p className="text-xs text-muted-foreground">画面只在你的设备上处理，不会上传或保存</p>
          </div>
        ) : null}
        {ready && camera === "starting" ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-sm text-muted-foreground">正在开启摄像头…</p>
          </div>
        ) : null}
        {ready && camera === "on" && trails.length === 0 ? (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-sm text-foreground/80">挥手或摆动身体，光圈会跟着你动</p>
            <Button size="lg" onClick={() => setCountdown(3)}>
              开始 6 秒律动
            </Button>
          </div>
        ) : null}
        {ready && camera === "failed" && trails.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="font-display text-2xl text-foreground/80 sm:text-3xl">
              按住并滑动，开始 6 秒律动
            </p>
            <p className="text-xs text-muted-foreground">摄像头用不了，先用滑动代替身体律动</p>
          </div>
        ) : null}
        {countdown !== null ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="font-display text-8xl">{countdown}</p>
          </div>
        ) : null}
        {recording && recordAs ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-secondary">
            <div
              className={`h-full ${BAR_CLASS[recordAs]}`}
              style={{ width: `${(live.length / STEP_COUNT) * 100}%` }}
            />
          </div>
        ) : null}
      </div>
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>← 低音</span>
        <span className="text-center">越靠上越明亮，越靠下越柔和</span>
        <span>高音 →</span>
      </div>
    </div>
  );
}
