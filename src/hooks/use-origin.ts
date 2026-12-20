import { useEffect, useState } from "react";

/** The site address, known only in the browser; empty during the first render. */
export function useOrigin(): string {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}
