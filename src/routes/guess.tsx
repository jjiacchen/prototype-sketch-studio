import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { GameShell } from "@/components/GameShell";
import { GroovePad } from "@/components/GroovePad";
import { Button } from "@/components/ui/button";
import { useGroovePlayback } from "@/hooks/use-groove-playback";
import { STEP_COUNT, decodeGroove, encodeGroove, type Groove } from "@/lib/groove";

const DESCRIPTION = "朋友用身体律动写了一段音乐。听一听，猜猜对方是怎么动的，再用你的律动做出一样的旋律。";

export const Route = createFileRoute("/guess")({
  validateSearch: (search: Record<string, unknown>): { g?: string } =>
    typeof search["g"] === "string" ? { g: search["g"] } : {},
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
  const { g } = Route.useSearch();
  const original = useMemo(() => decodeGroove(g), [g]);
  const [guess, setGuess] = useState<Groove | null>(null);
  const [listens, setListens] = useState(0);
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

  return (
    <GameShell step="第 2 步 · 猜">
      <section className="grid gap-8 py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="space-y-6">
          <h1 className="font-display text-5xl leading-tight">
            <span className="block">听这段音乐</span>
            <span className="block text-player-b">猜对方怎么动</span>
          </h1>
          <p className="text-muted-foreground">
            朋友对着摄像头律动了 6 秒，变成了下面这段音乐。你看不到动作，只能听。想听几遍都可以。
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
        </div>

        <div className="space-y-4">
          <GroovePad
            trails={guess ? [{ groove: guess, player: "b" }] : []}
            recordAs={guess ? null : "b"}
            playStep={playing?.kind === "b" ? playing.step : null}
            onRecorded={setGuess}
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
                }}
              >
                重来
              </Button>
              <Button asChild>
                <Link to="/result" search={{ g, r: encodeGroove(guess) }}>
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
