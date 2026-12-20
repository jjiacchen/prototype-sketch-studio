// Browser-only sound engine. Call these from event handlers or effects, never during render.
import { BEAT_EVERY, STEP_MS, noteFrequency, noteIndex, shouldTrigger, type Groove, type Point } from "./groove";

let context: AudioContext | null = null;

export function unlockAudio(): AudioContext {
  if (!context) context = new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function note(ctx: AudioContext, out: AudioNode, point: Point, when: number) {
  const brightness = 1 - point.y;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = noteFrequency(noteIndex(point.x));
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 500 + brightness * 4200;
  const gain = ctx.createGain();
  const peak = 0.08 + brightness * 0.22;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.45);
  osc.connect(filter).connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + 0.5);
}

function kick(ctx: AudioContext, out: AudioNode, when: number) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(130, when);
  osc.frequency.exponentialRampToValueAtTime(45, when + 0.12);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
  osc.connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + 0.2);
}

export function playNote(point: Point) {
  const ctx = unlockAudio();
  note(ctx, ctx.destination, point, ctx.currentTime);
}

export function playKick() {
  const ctx = unlockAudio();
  kick(ctx, ctx.destination, ctx.currentTime);
}

export const PLAYBACK_LEAD_MS = 60;

/** Schedules whole grooves; pan separates two grooves left and right. Returns a stop function. */
export function playGrooves(items: { groove: Groove; pan: number }[]): () => void {
  const ctx = unlockAudio();
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const start = ctx.currentTime + PLAYBACK_LEAD_MS / 1000;
  const length = Math.max(0, ...items.map((item) => item.groove.length));
  for (let i = 0; i < length; i += BEAT_EVERY) kick(ctx, master, start + (i * STEP_MS) / 1000);
  for (const item of items) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = item.pan;
    panner.connect(master);
    item.groove.forEach((step, i) => {
      if (step && shouldTrigger(item.groove, i)) note(ctx, panner, step, start + (i * STEP_MS) / 1000);
    });
  }
  return () => {
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.disconnect();
  };
}
