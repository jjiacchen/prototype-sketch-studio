import { describe, expect, it } from "vitest";
import { STEP_COUNT, decodeGroove, encodeGroove, similarityScore, type Groove } from "@/lib/groove";

const fill = (x: number, y: number): Groove => Array.from({ length: STEP_COUNT }, () => ({ x, y }));
const silence: Groove = Array.from({ length: STEP_COUNT }, () => null);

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
    const near = similarityScore(original, fill(0.6, 0.5));
    const far = similarityScore(original, fill(0.95, 0.5));
    expect(near).toBeLessThan(100);
    expect(near).toBeGreaterThan(far);
  });
});

describe("groove links", () => {
  it("a groove sent through a link still sounds the same", () => {
    const original: Groove = Array.from({ length: STEP_COUNT }, (_, i) =>
      i % 4 === 3 ? null : { x: ((i * 7) % 12) / 12 + 0.03, y: ((i * 3) % 10) / 10 },
    );
    const received = decodeGroove(encodeGroove(original));
    expect(received).not.toBeNull();
    expect(similarityScore(original, received ?? [])).toBeGreaterThanOrEqual(97);
    expect(received?.map((step) => step === null)).toEqual(original.map((step) => step === null));
  });

  it("rejects a broken link", () => {
    expect(decodeGroove("abc")).toBeNull();
    expect(decodeGroove(undefined)).toBeNull();
  });
});
