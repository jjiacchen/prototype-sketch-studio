import { describe, expect, it } from "vitest";
import {
  FIGURE_FRAMES,
  JOINT_COUNT,
  STEP_COUNT,
  decodeFigure,
  decodeGroove,
  encodeFigure,
  encodeGroove,
  noteIndex,
  settleHeight,
  similarityScore,
  type Figure,
  type Groove,
} from "@/lib/groove";
import { LEFT_WRIST, RIGHT_WRIST, pickHand } from "@/lib/pose";

const fill = (x: number, y: number): Groove => Array.from({ length: STEP_COUNT }, () => ({ x, y }));
const silence: Groove = Array.from({ length: STEP_COUNT }, () => null);

describe("notes", () => {
  it("a higher hand plays a higher note", () => {
    expect(noteIndex({ x: 0.5, y: 0.1 })).toBeGreaterThan(noteIndex({ x: 0.5, y: 0.9 }));
  });

  it("a hand hovering on a note border does not flicker", () => {
    const held = 0.52;
    const nudged = settleHeight(0.49, held);
    expect(noteIndex({ x: 0, y: nudged })).toBe(noteIndex({ x: 0, y: held }));
    expect(noteIndex({ x: 0, y: settleHeight(0.2, held) })).not.toBe(noteIndex({ x: 0, y: held }));
  });
});

describe("similarityScore", () => {
  it("gives 100 when the guess repeats the original movement", () => {
    const original: Groove = Array.from({ length: STEP_COUNT }, (_, i) =>
      i % 5 === 0 ? null : { x: (i % 12) / 12 + 0.01, y: (i % 7) / 7 },
    );
    expect(similarityScore(original, original)).toBe(100);
  });

  it("gives 0 for a movement in the opposite corner", () => {
    expect(similarityScore(fill(0.02, 0.05), fill(0.98, 0.95))).toBe(0);
  });

  it("gives 0 when the guesser does not move at all", () => {
    expect(similarityScore(fill(0.5, 0.5), silence)).toBe(0);
  });

  it("scores a near miss between a perfect match and a far miss", () => {
    const original = fill(0.5, 0.5);
    const near = similarityScore(original, fill(0.5, 0.35));
    const far = similarityScore(original, fill(0.5, 0.05));
    expect(near).toBeLessThan(100);
    expect(near).toBeGreaterThan(far);
  });
});

describe("links", () => {
  it("a groove sent through a link still sounds the same", () => {
    const original: Groove = Array.from({ length: STEP_COUNT }, (_, i) =>
      i % 4 === 3 ? null : { x: ((i * 7) % 12) / 12 + 0.03, y: ((i * 3) % 10) / 10 },
    );
    const received = decodeGroove(encodeGroove(original));
    expect(received).not.toBeNull();
    expect(similarityScore(original, received ?? [])).toBeGreaterThanOrEqual(97);
    expect(received?.map((step) => step === null)).toEqual(original.map((step) => step === null));
  });

  it("the figure sent through a link keeps its shape", () => {
    const original: Figure = Array.from({ length: FIGURE_FRAMES }, (_, f) =>
      f === 3
        ? null
        : Array.from({ length: JOINT_COUNT }, (_, j) =>
            j === 8 ? null : { x: (j + 0.5) / 10, y: ((f + j) % 10) / 10 + 0.02 },
          ),
    );
    const received = decodeFigure(encodeFigure(original));
    expect(received?.[3]).toBeNull();
    expect(received?.[0]?.[8]).toBeNull();
    const joint = received?.[5]?.[2];
    expect(joint?.x).toBeCloseTo(0.25, 1);
    expect(joint?.y).toBeCloseTo(0.72, 1);
  });

  it("rejects a broken link", () => {
    expect(decodeGroove("abc")).toBeNull();
    expect(decodeGroove(undefined)).toBeNull();
    expect(decodeFigure("abc")).toBeNull();
  });
});

describe("pickHand", () => {
  const pose = (left: { x: number; y: number } | null, right: { x: number; y: number } | null) => {
    const joints = Array.from({ length: JOINT_COUNT }, () => null as { x: number; y: number } | null);
    joints[LEFT_WRIST] = left;
    joints[RIGHT_WRIST] = right;
    return joints;
  };

  it("the higher hand plays", () => {
    expect(pickHand(pose({ x: 0.3, y: 0.7 }, { x: 0.7, y: 0.2 }), null)?.joint).toBe(RIGHT_WRIST);
  });

  it("keeps the playing hand until the other is clearly higher", () => {
    expect(pickHand(pose({ x: 0.3, y: 0.5 }, { x: 0.7, y: 0.47 }), LEFT_WRIST)?.joint).toBe(LEFT_WRIST);
    expect(pickHand(pose({ x: 0.3, y: 0.5 }, { x: 0.7, y: 0.2 }), LEFT_WRIST)?.joint).toBe(RIGHT_WRIST);
  });

  it("is silent when no hand is in the picture", () => {
    expect(pickHand(pose({ x: 0.3, y: 1.3 }, null), LEFT_WRIST)).toBeNull();
    expect(pickHand(null, null)).toBeNull();
  });
});
