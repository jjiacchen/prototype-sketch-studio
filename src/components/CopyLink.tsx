import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-card p-2">
      <input
        readOnly
        value={url}
        aria-label={label}
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 truncate bg-transparent px-2 text-sm text-muted-foreground outline-hidden"
      />
      <Button onClick={copy} className="shrink-0">
        {copied ? "已复制" : "复制链接"}
      </Button>
    </div>
  );
}
