import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { StickFigure } from "@/components/StickFigure";
import { Button } from "@/components/ui/button";
import {
  BEAT_EVERY,
  FIGURE_EVERY,
  NOTE_COUNT,
  STEP_COUNT,
  STEP_MS,
  figureFrameAt,
  settleHeight,
  shouldTrigger,
  type Figure,
  type Groove,
  type Point,
  type Pose,
} from "@/lib/groove";
import { playKick, playNote, unlockAudio } from "@/lib/groove-audio";
import { pickHand, toPose } from "@/lib/pose";
import { createPoseTracker, type PoseTracker } from "@/lib/pose-tracker";

const W = 160;
const H = 100;
const SMOOTHING = 0.5;

export type Player = "a" | "b";
export type Trail = {
  groove: Groove;
  player: Player;
  figure?: Figure | null;
  /** Show only the figure, not where the hand went. */
  hideTrail?: boolean;
};
type Camera = "idle" | "starting" | "on" | "failed";

const TRAIL_CLASS: Record<Player, string> = {
  a: "stroke-player-a fill-player-a",
  b: "stroke-player-b fill-player-b",
};
const STROKE_CLASS: Record<Player, string> = { a: "stroke-player-a", b: "stroke-player-b" };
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
          strokeWidth={0.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.35}
        />
      ))}
      {head ? <circle cx={head.x * W} cy={head.y * H} r={3.5} stroke="none" opacity={0.9} /> : null}
    </g>
  );
}

type Props = {
  trails: Trail[];
  /** Which player may record right now; null makes the pad display-only. */
  recordAs: Player | null;
  playStep: number | null;
  /** A figure to follow while recording. */
  guide?: Figure | null;
  onRecorded: (groove: Groove, figure: Figure | null) => void;
};

export function GroovePad({ trails, recordAs, playStep, guide, onRecorded }: Props) {
  const pointer = useRef({ down: false, x: 0.5, y: 0.5 });
  const hand = useRef<number | null>(null);
  const poseRef = useRef<Pose | null>(null);
  const session = useRef<{ start: number; steps: Groove; poses: Figure; frame: number } | null>(
    null,
  );
  const onRecordedRef = useRef(onRecorded);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<PoseTracker | null>(null);
  const cameraRef = useRef<Camera>("idle");
  const [live, setLive] = useState<Groove | null>(null);
  const [camera, setCameraState] = useState<Camera>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [livePose, setLivePose] = useState<Pose | null>(null);

  const setCamera = (next: Camera) => {
    cameraRef.current = next;
    setCameraState(next);
  };

  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  useEffect(
    () => () => {
      if (session.current) cancelAnimationFrame(session.current.frame);
      session.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      trackerRef.current?.close();
    },
    [],
  );

  // Follow the body: the raised hand plays, its height picks the note.
  useEffect(() => {
    if (camera !== "on") return;
    const video = videoRef.current;
    const tracker = trackerRef.current;
    if (!video || !tracker) return;
    let frame = 0;
    let lastTime = -1;
    const analyse = () => {
      frame = requestAnimationFrame(analyse);
      if (video.readyState < 2 || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      const landmarks = tracker.detect(video, performance.now());
      const pose = landmarks ? toPose(landmarks) : null;
      poseRef.current = pose;
      setLivePose(pose);
      const picked = pickHand(pose, hand.current);
      const p = pointer.current;
      if (picked) {
        const sameHand = p.down && hand.current === picked.joint;
        const x = sameHand ? p.x + (picked.point.x - p.x) * SMOOTHING : picked.point.x;
        const y = sameHand ? p.y + (picked.point.y - p.y) * SMOOTHING : picked.point.y;
        p.x = x;
        p.y = settleHeight(y, sameHand ? p.y : null);
        p.down = true;
        hand.current = picked.joint;
        setCursor({ x: p.x, y: p.y });
      } else {
        p.down = false;
        hand.current = null;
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
      if (index % FIGURE_EVERY === 0) current.poses.push(poseRef.current);
      if (index % BEAT_EVERY === 0) playKick();
      if (step && shouldTrigger(current.steps, index)) playNote(step);
      changed = true;
    }
    if (changed) setLive([...current.steps]);
    if (current.steps.length >= STEP_COUNT) {
      session.current = null;
      setLive(null);
      const tracked = cameraRef.current === "on" && current.poses.some((pose) => pose !== null);
      onRecordedRef.current(current.steps, tracked ? current.poses : null);
      return;
    }
    current.frame = requestAnimationFrame(tick);
  }, []);

  const startSession = useCallback(() => {
    if (session.current) return;
    session.current = { start: performance.now(), steps: [], poses: [], frame: 0 };
    tick();
  }, [tick]);

  const startCamera = async () => {
    unlockAudio();
    setCamera("starting");
    try {
      const [stream, tracker] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 400 },
          audio: false,
        }),
        trackerRef.current ?? createPoseTracker(),
      ]);
      streamRef.current = stream;
      trackerRef.current = tracker;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setCamera("on");
    } catch (error) {
      console.warn("Camera or body tracking could not start", error);
      streamRef.current?.getTracks().forEach((track) => track.stop());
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
  const shownStep = recording ? null : playStep;
  const guidePose = recording && guide ? figureFrameAt(guide, live.length - 1) : null;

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
          className={`absolute inset-0 h-full w-full -scale-x-100 object-fill opacity-25 ${
            showVideo ? "" : "hidden"
          }`}
        />
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          {Array.from({ length: NOTE_COUNT - 1 }, (_, i) => (
            <line
              key={i}
              y1={((i + 1) * H) / NOTE_COUNT}
              y2={((i + 1) * H) / NOTE_COUNT}
              x1={0}
              x2={W}
              className="stroke-border"
              strokeWidth={0.3}
            />
          ))}
          {shown.map((trail) => {
            const pose =
              shownStep !== null && trail.figure ? figureFrameAt(trail.figure, shownStep) : null;
            return (
              <g key={trail.player} data-testid={`trail-${trail.player}`}>
                {trail.hideTrail ? null : <TrailShape trail={trail} playStep={shownStep} />}
                {pose ? (
                  <g data-testid={`figure-${trail.player}`}>
                    <StickFigure pose={pose} w={W} h={H} className={STROKE_CLASS[trail.player]} />
                  </g>
                ) : null}
              </g>
            );
          })}
          {guidePose ? (
            <g data-testid="figure-guide">
              <StickFigure pose={guidePose} w={W} h={H} className="stroke-player-a" opacity={0.6} />
            </g>
          ) : null}
          {showVideo && livePose && recordAs ? (
            <g data-testid="figure-live">
              <StickFigure pose={livePose} w={W} h={H} className={STROKE_CLASS[recordAs]} />
            </g>
          ) : null}
          {showVideo && cursor && recordAs ? (
            <circle
              cx={cursor.x * W}
              cy={cursor.y * H}
              r={4}
              className={TRAIL_CLASS[recordAs]}
              stroke="none"
            />
          ) : null}
        </svg>

        {ready && camera === "idle" ? (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-6 text-center">
            <Button size="lg" onClick={startCamera}>
              开启摄像头
            </Button>
            <p className="text-xs text-muted-foreground">
              画面只在你的设备上识别，不会上传或保存，对方只会看到一个抽象小人
            </p>
          </div>
        ) : null}
        {ready && camera === "starting" ? (
          <div className="absolute inset-x-0 bottom-0 p-6 text-center">
            <p className="text-sm text-muted-foreground">正在开启摄像头和动作识别…</p>
          </div>
        ) : null}
        {ready && camera === "on" ? (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-sm text-foreground/80">
              {livePose
                ? cursor
                  ? "很好，举起的那只手在发声"
                  : "举起一只手，让它出现在画面里"
                : "退后一点，让上半身出现在画面里"}
            </p>
            <Button size="lg" onClick={() => setCountdown(3)}>
              开始 6 秒律动
            </Button>
          </div>
        ) : null}
        {ready && camera === "failed" ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-6 text-center">
            <p className="font-display text-2xl text-foreground/80 sm:text-3xl">
              按住并滑动，开始 6 秒律动
            </p>
            <p className="text-xs text-muted-foreground">
              摄像头或动作识别用不了，先用滑动代替（这样不会有小人影）
            </p>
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
      <p className="text-center text-xs text-muted-foreground">
        手举得越高，音越高 · 手越靠右，声音越明亮 · 手放下就是休止
      </p>
    </div>
  );
}
