import type { Point, Pose } from "@/lib/groove";

const BONES: [number, number][] = [
  [1, 2],
  [1, 3],
  [3, 5],
  [2, 4],
  [4, 6],
  [7, 8],
];

const middle = (a: Point | null, b: Point | null): Point | null =>
  a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : (a ?? b);

/** An abstract little person drawn from nine joints, inside an SVG of size w by h. */
export function StickFigure({
  pose,
  w,
  h,
  className,
  opacity = 1,
}: {
  pose: Pose;
  w: number;
  h: number;
  className: string;
  opacity?: number;
}) {
  const at = (index: number): Point | null => {
    const joint = pose[index];
    return joint ? { x: joint.x * w, y: joint.y * h } : null;
  };
  const leftShoulder = at(1);
  const rightShoulder = at(2);
  const chest = middle(leftShoulder, rightShoulder);
  const span =
    leftShoulder && rightShoulder
      ? Math.hypot(leftShoulder.x - rightShoulder.x, leftShoulder.y - rightShoulder.y)
      : h * 0.2;
  const head = at(0) ?? (chest ? { x: chest.x, y: chest.y - span * 0.75 } : null);
  const waist = middle(at(7), at(8)) ?? (chest ? { x: chest.x, y: chest.y + span * 1.3 } : null);

  return (
    <g
      className={className}
      fill="none"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    >
      {BONES.map(([from, to]) => {
        const a = at(from);
        const b = at(to);
        return a && b ? <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> : null;
      })}
      {chest && waist ? <line x1={chest.x} y1={chest.y} x2={waist.x} y2={waist.y} /> : null}
      {head ? <circle cx={head.x} cy={head.y} r={Math.max(3, span * 0.32)} /> : null}
    </g>
  );
}
