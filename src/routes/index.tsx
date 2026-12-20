import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CopyLink } from "@/components/CopyLink";
import { GameShell } from "@/components/GameShell";
import { GroovePad } from "@/components/GroovePad";
import { Button } from "@/components/ui/button";
import { useGroovePlayback } from "@/hooks/use-groove-playback";
import { useOrigin } from "@/hooks/use-origin";
import {
  MIN_NOTES,
  countNotes,
  encodeFigure,
  encodeGroove,
  type Figure,
  type Groove,
} from "@/lib/groove";

const DESCRIPTION = "对着摄像头随意律动，动作变成一段音乐。把链接发给朋友，看对方能不能只凭听就跳出一样的旋律。";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "律动回声 · 用身体写一段音乐，让朋友来猜" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "律动回声 · 用身体写一段音乐，让朋友来猜" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  { title: "你来律动", text: "对着摄像头举手摆动 6 秒，手的高低变成一段旋律。" },
  { title: "朋友来猜", text: "对方听着音乐，可以看你的小人影提示，模仿你的动作。" },
  { title: "揭晓对比", text: "两段律动和音乐叠在一起，看看有多像。" },
];

function Index() {
  const [groove, setGroove] = useState<Groove | null>(null);
  const [figure, setFigure] = useState<Figure | null>(null);
  const { playing, play, stop } = useGroovePlayback();
  const origin = useOrigin();
  const enough = groove !== null && countNotes(groove) >= MIN_NOTES;
  const share = groove
    ? { g: encodeGroove(groove), ...(figure ? { f: encodeFigure(figure) } : {}) }
    : null;

  const retry = () => {
    stop();
    setGroove(null);
    setFigure(null);
  };

  return (
    <GameShell step="第 1 步 · 出题">
      <section className="grid gap-8 py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="space-y-6">
          <h1 className="font-display text-5xl leading-tight sm:text-6xl">
            <span className="block">用身体写段音乐</span>
            <span className="block text-player-a">让朋友来猜</span>
          </h1>
          <ol className="space-y-4">
            {STEPS.map((item, i) => (
              <li key={item.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                <span className="font-display text-2xl text-muted-foreground">{i + 1}</span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <GroovePad
            trails={groove ? [{ groove, player: "a", figure }] : []}
            recordAs={groove ? null : "a"}
            playStep={playing?.step ?? null}
            onRecorded={(recorded, recordedFigure) => {
              setGroove(recorded);
              setFigure(recordedFigure);
            }}
          />
          {groove ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => (playing ? stop() : play("a", [{ groove, pan: 0 }]))}
                >
                  {playing ? "停止" : "听一遍"}
                </Button>
                <Button variant="outline" onClick={retry}>
                  重来
                </Button>
              </div>
              {enough && share ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    把这个链接发给朋友。对方能听到音乐、看到你的小人影提示，看不到你的真实画面。
                  </p>
                  <CopyLink
                    label="出题链接"
                    url={`${origin}/guess?${new URLSearchParams(share).toString()}`}
                  />
                  <Link
                    to="/guess"
                    search={share}
                    className="inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    自己先打开看看
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-destructive">动作太少，音乐几乎是空的。点“重来”再律动一次。</p>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </GameShell>
  );
}
