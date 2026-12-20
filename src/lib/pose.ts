// Turns body landmarks into the nine-joint figure and decides which hand plays.
import { JOINT_COUNT, type Point, type Pose } from "./groove";

// MediaPipe pose landmark numbers for: nose, shoulders, elbows, wrists, hips.
const LANDMARKS = [0, 11, 12, 13, 14, 15, 16, 23, 24];
const MIN_VISIBILITY = 0.5;
// The outer edge of the camera picture is not used, so notes stay within easy reach.
const EDGE = 0.1;
const SWITCH_MARGIN = 0.08;

export const LEFT_WRIST = 5;
export const RIGHT_WRIST = 6;

type Landmark = { x: number; y: number; visibility?: number };

const stretch = (value: number) => (value - EDGE) / (1 - 2 * EDGE);

/** Mirrors the picture like a selfie, so moving right on screen is moving your right. */
export function toPose(landmarks: Landmark[]): Pose | null {
  const pose: Pose = [];
  for (let j = 0; j < JOINT_COUNT; j++) {
    const landmark = landmarks[LANDMARKS[j] ?? 0];
    if (!landmark || (landmark.visibility ?? 1) < MIN_VISIBILITY) pose.push(null);
    else pose.push({ x: stretch(1 - landmark.x), y: stretch(landmark.y) });
  }
  return pose.some((joint) => joint !== null) ? pose : null;
}

const inPlay = (point: Point | null | undefined): point is Point =>
  !!point && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;

/**
 * The raised hand plays. With both hands up, the higher one plays, and it keeps playing until
 * the other is clearly higher. No hand in the picture means silence.
 */
export function pickHand(
  pose: Pose | null,
  current: number | null,
): { joint: number; point: Point } | null {
  const left = pose?.[LEFT_WRIST];
  const right = pose?.[RIGHT_WRIST];
  const leftIn = inPlay(left);
  const rightIn = inPlay(right);
  if (leftIn && rightIn) {
    if (current === LEFT_WRIST && right.y > left.y - SWITCH_MARGIN)
      return { joint: LEFT_WRIST, point: left };
    if (current === RIGHT_WRIST && left.y > right.y - SWITCH_MARGIN)
      return { joint: RIGHT_WRIST, point: right };
    return left.y <= right.y
      ? { joint: LEFT_WRIST, point: left }
      : { joint: RIGHT_WRIST, point: right };
  }
  if (leftIn) return { joint: LEFT_WRIST, point: left };
  if (rightIn) return { joint: RIGHT_WRIST, point: right };
  return null;
}
