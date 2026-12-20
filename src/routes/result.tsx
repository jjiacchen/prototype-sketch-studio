import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { CopyLink } from "@/components/CopyLink";
import { GameShell } from "@/components/GameShell";
import { GroovePad } from "@/components/GroovePad";
import { PianoRoll } from "@/components/PianoRoll";
import { Button } from "@/components/ui/button";
import { useGroovePlayback, type PlayKind } from "@/hooks/use-groove-playback";
import { useOrigin } from "@/hooks/use-origin";
import { decodeFigure, decodeGroove, similarityScore } from "@/lib/groove";
import { textParams } from "@/lib/search";

const DESCRIPTION = "原来的律动和模仿的律动叠在一起，听一听、看一看两段音乐有多像。";

export const Route = createFileRoute("/result")({
  validateSearch: (search: Record<string, unknown>) =>
    textParams(search, ["g", "f", "r", "rf"] as const),
  head: () => ({
    meta: [
      { title: "律动对比结果 · 律动回声" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "律动对比结果出来了" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Result,
});

function verdict(score: number): string {
  if (score >= 85) return "心有灵犀";
  if (score >= 60) return "相当接近";
  if (score >= 35) return "有点意思";
  return "各跳各的";
}

const noop = () => {};

function Result() {
  const search = Route.useSearch();
  const { g, f, r, rf } = search;
  const original = useMemo(() => decodeGroove(g), [g]);
  const guess = useMemo(() => decodeGroove(r), [r]);
  const figure = useMemo(() => decodeFigure(f), [f]);
  const guessFigure = useMemo(() => decodeFigure(rf), [rf]);
  const { playing, play, stop } = useGroovePlayback();
  const origin = useOrigin();

  if (!original || !guess) {
    return (
      <GameShell step="第 3 步 · 对比">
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

  const score = similarityScore(original, guess);
  const buttons: { kind: PlayKind; label: string }[] = [
    { kind: "a", label: "听原曲" },
    { kind: "b", label: "听模仿" },
    { kind: "both", label: "同时听" },
  ];
  const start = (kind: PlayKind) => {
    if (kind === "a") play(kind, [{ groove: original, pan: 0 }]);
    else if (kind === "b") play(kind, [{ groove: guess, pan: 0 }]);
    else
      play(kind, [
        { groove: original, pan: -0.8 },
        { groove: guess, pan: 0.8 },
      ]);
  };

  return (
    <GameShell step="第 3 步 · 对比">
      <section className="grid gap-8 py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="space-y-6">
          <div>
            <p className="text-sm text-muted-foreground">相似度</p>
            <p className="font-display text-8xl leading-none" data-testid="score">
              {score}
              <span className="text-4xl text-muted-foreground">%</span>
            </p>
            <h1 className="mt-2 font-display text-4xl">{verdict(score)}</h1>
          </div>
          <div className="flex gap-4 text-sm">
            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-player-a" />
              原来的律动
            </span>
            <span className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-player-b" />
              模仿的律动
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {buttons.map((button) => (
              <Button
                key={button.kind}
                variant={playing?.kind === button.kind ? "default" : "secondary"}
                onClick={() => (playing?.kind === button.kind ? stop() : start(button.kind))}
              >
                {playing?.kind === button.kind ? "停止" : button.label}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {figure || guessFigure ? "播放时，两个小人会一起重演当时的动作。" : ""}
            “同时听”时原曲在左耳，模仿在右耳。
          </p>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">把结果发回给出题的朋友：</p>
            <CopyLink
              label="结果链接"
              url={`${origin}/result?${new URLSearchParams(search).toString()}`}
            />
          </div>
          <Button asChild variant="outline">
            <Link to="/">我也来出一题</Link>
          </Button>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-sm font-medium">两个人是怎么动的</h2>
            <GroovePad
              trails={[
                { groove: original, player: "a", figure },
                { groove: guess, player: "b", figure: guessFigure },
              ]}
              recordAs={null}
              playStep={playing?.step ?? null}
              onRecorded={noop}
            />
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-medium">两段音乐逐拍对比</h2>
            <PianoRoll original={original} guess={guess} playStep={playing?.step ?? null} />
            <p className="text-xs text-muted-foreground">
              从左到右是 6 秒时间，越高的音越靠上。两种颜色重叠得越多，音乐越像。
            </p>
          </div>
        </div>
      </section>
    </GameShell>
  );
}
