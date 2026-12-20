import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function GameShell({ step, children }: { step: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" className="font-display text-2xl tracking-wide">
          律动<span className="text-player-a">回</span>
          <span className="text-player-b">声</span>
        </Link>
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{step}</span>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-16">{children}</main>
    </div>
  );
}
