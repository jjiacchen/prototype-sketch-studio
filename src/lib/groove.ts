// Shared rules for the groove game: how a movement becomes notes, and how two movements are compared.

export const STEP_COUNT = 48;
export const STEP_MS = 125;
export const NOTE_COUNT = 8;
export const BEAT_EVERY = 4;
export const MIN_NOTES = 6;

export type Point = { x: number; y: number };
export type Step = Point | null;
export type Groove = Step[];

const PENTATONIC = [0, 2, 4, 7, 9];
const BASE_FREQUENCY = 220;

/** The higher the hand (smaller y), the higher the note. Left-right (x) is brightness. */
export function noteIndex(point: Point): number {
  return Math.min(NOTE_COUNT - 1, Math.max(0, Math.floor((1 - point.y) * NOTE_COUNT)));
}

/** Keeps a hand that hovers on the border between two notes from flickering between them. */
export function settleHeight(y: number, previous: number | null): number {
  if (previous === null) return y;
  const held = noteIndex({ x: 0, y: previous });
  const position = (1 - y) * NOTE_COUNT;
  const nearHeld = position > held - 0.25 && position < held + 1.25;
  return nearHeld && noteIndex({ x: 0, y }) !== held ? previous : y;
}

export function noteFrequency(index: number): number {
  const octave = Math.floor(index / PENTATONIC.length);
  const semitones = (PENTATONIC[index % PENTATONIC.length] ?? 0) + 12 * octave;
  return BASE_FREQUENCY * 2 ** (semitones / 12);
}

/** A note sounds when the finger lands or moves to a different pitch; holding still sustains. */
export function shouldTrigger(groove: Groove, index: number): boolean {
  const step = groove[index];
  if (!step) return false;
  const previous = index > 0 ? groove[index - 1] : null;
  if (!previous) return true;
  return noteIndex(previous) !== noteIndex(step);
}

export function countNotes(groove: Groove): number {
  return groove.filter((step) => step !== null).length;
}

const PITCH_TOLERANCE = 3;
const BRIGHTNESS_TOLERANCE = 0.5;
const NEIGHBOUR_FACTOR = 0.7;

function stepSimilarity(a: Step, b: Step): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const pitch = Math.max(0, 1 - Math.abs(noteIndex(a) - noteIndex(b)) / PITCH_TOLERANCE);
  const brightness = Math.max(0, 1 - Math.abs(a.x - b.x) / BRIGHTNESS_TOLERANCE);
  return pitch * 0.75 + brightness * 0.25;
}

/** 0-100: how closely the guess matches the original, forgiving a one-step timing slip. */
export function similarityScore(original: Groove, guess: Groove): number {
  let total = 0;
  let counted = 0;
  for (let i = 0; i < STEP_COUNT; i++) {
    const a = original[i] ?? null;
    const b = guess[i] ?? null;
    if (!a && !b) continue;
    counted++;
    const exact = stepSimilarity(a, b);
    const before = i > 0 ? stepSimilarity(a, guess[i - 1] ?? null) : 0;
    const after = i < STEP_COUNT - 1 ? stepSimilarity(a, guess[i + 1] ?? null) : 0;
    total += Math.max(exact, a ? Math.max(before, after) * NEIGHBOUR_FACTOR : 0);
  }
  if (counted === 0) return 0;
  return Math.round((total / counted) * 100);
}

// Link format: two base-36 characters per step (x then y), "--" for a rest.
const LEVELS = 36;

export function encodeGroove(groove: Groove): string {
  const level = (value: number) =>
    Math.min(LEVELS - 1, Math.max(0, Math.floor(value * LEVELS))).toString(LEVELS);
  let text = "";
  for (let i = 0; i < STEP_COUNT; i++) {
    const step = groove[i] ?? null;
    text += step ? level(step.x) + level(step.y) : "--";
  }
  return text;
}

export function decodeGroove(text: string | undefined): Groove | null {
  if (!text || text.length !== STEP_COUNT * 2) return null;
  const groove: Groove = [];
  for (let i = 0; i < STEP_COUNT; i++) {
    const pair = text.slice(i * 2, i * 2 + 2);
    if (pair === "--") {
      groove.push(null);
      continue;
    }
    if (!/^[0-9a-z]{2}$/.test(pair)) return null;
    const x = parseInt(pair.charAt(0), LEVELS);
    const y = parseInt(pair.charAt(1), LEVELS);
    groove.push({ x: (x + 0.5) / LEVELS, y: (y + 0.5) / LEVELS });
  }
  return groove;
}

// The abstract figure: nine joints, saved every other step. No camera picture is ever stored.
// Joints: head, shoulders, elbows, wrists, hips (each pair is screen-left then screen-right).
export const JOINT_COUNT = 9;
export const FIGURE_EVERY = 2;
export const FIGURE_FRAMES = STEP_COUNT / FIGURE_EVERY;
export type Pose = (Point | null)[];
export type Figure = (Pose | null)[];

export function figureFrameAt(figure: Figure, step: number): Pose | null {
  return figure[Math.floor(step / FIGURE_EVERY)] ?? null;
}

export function encodeFigure(figure: Figure): string {
  const level = (value: number) =>
    Math.min(LEVELS - 1, Math.max(0, Math.floor(value * LEVELS))).toString(LEVELS);
  let text = "";
  for (let f = 0; f < FIGURE_FRAMES; f++) {
    const pose = figure[f] ?? null;
    for (let j = 0; j < JOINT_COUNT; j++) {
      const joint = pose?.[j] ?? null;
      text += joint ? level(joint.x) + level(joint.y) : "--";
    }
  }
  return text;
}

export function decodeFigure(text: string | undefined): Figure | null {
  if (!text || text.length !== FIGURE_FRAMES * JOINT_COUNT * 2) return null;
  const figure: Figure = [];
  for (let f = 0; f < FIGURE_FRAMES; f++) {
    const pose: Pose = [];
    for (let j = 0; j < JOINT_COUNT; j++) {
      const at = (f * JOINT_COUNT + j) * 2;
      const pair = text.slice(at, at + 2);
      if (pair === "--") pose.push(null);
      else if (!/^[0-9a-z]{2}$/.test(pair)) return null;
      else
        pose.push({
          x: (parseInt(pair.charAt(0), LEVELS) + 0.5) / LEVELS,
          y: (parseInt(pair.charAt(1), LEVELS) + 0.5) / LEVELS,
        });
    }
    figure.push(pose.some((joint) => joint !== null) ? pose : null);
  }
  return figure;
}
