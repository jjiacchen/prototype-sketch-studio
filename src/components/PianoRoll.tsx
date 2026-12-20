import { NOTE_COUNT, STEP_COUNT, noteIndex, type Groove } from "@/lib/groove";

export function PianoRoll({
  original,
  guess,
  playStep,
}: {
  original: Groove;
  guess: Groove;
  playStep: number | null;
}) {
  return (
    <svg
      viewBox={`0 0 ${STEP_COUNT} ${NOTE_COUNT}`}
      preserveAspectRatio="none"
      className="h-40 w-full rounded-xl border bg-pad"
      role="img"
      aria-label="原曲和模仿的音高逐拍对比"
    >
      {original.map((step, i) =>
        step ? (
          <rect
            key={`a${i}`}
            x={i + 0.05}
            y={NOTE_COUNT - 1 - noteIndex(step.x)}
            width={0.9}
            height={0.5}
            className="fill-player-a"
          />
        ) : null,
      )}
      {guess.map((step, i) =>
        step ? (
          <rect
            key={`b${i}`}
            x={i + 0.05}
            y={NOTE_COUNT - 1 - noteIndex(step.x) + 0.5}
            width={0.9}
            height={0.5}
            className="fill-player-b"
          />
        ) : null,
      )}
      {playStep !== null ? (
        <rect x={playStep} y={0} width={1} height={NOTE_COUNT} className="fill-foreground/20" />
      ) : null}
    </svg>
  );
}
