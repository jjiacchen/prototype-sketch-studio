import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { GameShell } from "@/components/GameShell";
import { GroovePad } from "@/components/GroovePad";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useGroovePlayback } from "@/hooks/use-groove-playback";
import {
  STEP_COUNT,
  decodeFigure,
  decodeGroove,
  encodeFigure,
  encodeGroove,
  type Figure,
  type Groove,
} from "@/lib/groove";
import { textParams } from "@/lib/search";

const DESCRIPTION = "朋友用身体律动写了一段音乐。听一听，看着小人影提示，用你的律动做出一样的旋律。";

export const Route = createFileRoute("/guess")({
  validateSearch: (search: Record<string, unknown>) => textParams(search, ["g", "f"] as const),
  head: () => ({
    meta: [
      { title: "听曲猜律动 · 律动回声" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "有人给你出了一道律动题" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Guess,
});

function Guess() {
  const { g, f } = Route.useSearch();
  const original = useMemo(() => decodeGroove(g), [g]);
  const figure = useMemo(() => decodeFigure(f), [f]);
  const [guess, setGuess] = useState<Groove | null>(null);
  const [guessFigure, setGuessFigure] = useState<Figure | null>(null);
  const [listens, setListens] = useState(0);
  const [hint, setHint] = useState(true);
  const { playing, play, stop } = useGroovePlayback();

  if (!original || !g) {
    return (
      <GameShell step="第 2 步 · 猜">
        <div className="space-y-4 py-16 text-center">
          <h1 className="font-display text-4xl">这个链接打不开</h1>
          <p className="text-muted-foreground">链接不完整或已损坏，请让朋友重新发一次。</p>
          <Button asChild>
            <Link to="/">我来出一题</Link>
          </Button>
        </div>
      </GameShell>
    );
  }

  const listening = playing?.kind === "a";
  const showHint = hint && figure !== null;
  const trails = guess
    ? [{ groove: guess, player: "b" as const, figure: guessFigure }]
    : showHint
      ? [{ groove: original, player: "a" as const, figure, hideTrail: true }]
      : [];

  return (
    <GameShell step="第 2 步 · 猜">
      <section className="grid gap-8 py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="space-y-6">
          <h1 className="font-display text-5xl leading-tight">
            <span className="block">听这段音乐</span>
            <span className="block text-player-b">猜对方怎么动</span>
          </h1>
          <p className="text-muted-foreground">
            朋友对着摄像头律动了 6 秒，变成了下面这段音乐。想听几遍都可以，然后用你的动作做出一样的旋律。
          </p>
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <Button
                onClick={() => {
                  if (listening) return stop();
                  setListens((count) => count + 1);
                  play("a", [{ groove: original, pan: 0 }]);
                }}
              >
                {listening ? "停止" : "听原曲"}
              </Button>
              <span className="text-xs text-muted-foreground">已听 {listens} 遍</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-player-a"
                style={{ width: `${listening ? ((playing.step + 1) / STEP_COUNT) * 100 : 0}%` }}
              />
            </div>
          </div>
          {figure ? (
            <div className="space-y-2 rounded-2xl border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="hint" className="font-medium">
                  小人影提示
                </Label>
                <Switch id="hint" checked={hint} onCheckedChange={setHint} />
              </div>
              <p className="text-sm text-muted-foreground">
                {hint
                  ? "听原曲时，橙色小人会重演朋友的动作；你律动时它也会带着你一起动。"
                  : "已关闭提示，只靠耳朵猜，难度更高。"}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">这道题没有小人影提示，只能靠耳朵猜。</p>
          )}
        </div>

        <div className="space-y-4">
          <GroovePad
            trails={trails}
            recordAs={guess ? null : "b"}
            playStep={guess ? (playing?.kind === "b" ? playing.step : null) : listening ? playing.step : null}
            guide={showHint ? figure : null}
            onRecorded={(recorded, recordedFigure) => {
              stop();
              setGuess(recorded);
              setGuessFigure(recordedFigure);
            }}
          />
          {guess ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  playing?.kind === "b" ? stop() : play("b", [{ groove: guess, pan: 0 }])
                }
              >
                {playing?.kind === "b" ? "停止" : "听我的"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  stop();
                  setGuess(null);
                  setGuessFigure(null);
                }}
              >
                重来
              </Button>
              <Button asChild>
                <Link
                  to="/result"
                  search={{
                    g,
                    ...(f ? { f } : {}),
                    r: encodeGroove(guess),
                    ...(guessFigure ? { rf: encodeFigure(guessFigure) } : {}),
                  }}
                >
                  揭晓对比
                </Link>
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    </GameShell>
  );
}
