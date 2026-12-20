import { useCallback, useEffect, useRef, useState } from "react";
import { STEP_COUNT, STEP_MS, type Groove } from "@/lib/groove";
import { PLAYBACK_LEAD_MS, playGrooves } from "@/lib/groove-audio";

export type PlayKind = "a" | "b" | "both";

export function useGroovePlayback() {
  const [playing, setPlaying] = useState<{ kind: PlayKind; step: number } | null>(null);
  const handle = useRef<{ stopAudio: () => void; frame: number } | null>(null);

  const stop = useCallback(() => {
    if (handle.current) {
      handle.current.stopAudio();
      cancelAnimationFrame(handle.current.frame);
      handle.current = null;
    }
    setPlaying(null);
  }, []);

  const play = useCallback(
    (kind: PlayKind, items: { groove: Groove; pan: number }[]) => {
      stop();
      const stopAudio = playGrooves(items);
      const start = performance.now() + PLAYBACK_LEAD_MS;
      const current = { stopAudio, frame: 0 };
      handle.current = current;
      const loop = () => {
        const step = Math.floor((performance.now() - start) / STEP_MS);
        if (step >= STEP_COUNT) {
          handle.current = null;
          setPlaying(null);
          return;
        }
        setPlaying({ kind, step: Math.max(0, step) });
        current.frame = requestAnimationFrame(loop);
      };
      loop();
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  return { playing, play, stop };
}
