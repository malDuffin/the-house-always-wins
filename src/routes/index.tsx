import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ComponentType } from "react";
import { bootFail, bootLog, bootOk, bootRun, bootUnblock } from "@/game/boot";
import { BootScreen } from "@/game/ui/BootScreen";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [App, setApp] = useState<ComponentType | null>(null);

  useEffect(() => {
    bootOk("doc", "HTML + CSS");
    bootRun("hydrate", "client runtime");
    bootOk("hydrate", "React 19");
    bootRun("shell", "fetching manager shell");
    const t0 = performance.now();
    let cancelled = false;
    const watchdog = window.setTimeout(() => {
      bootLog("Still pulling the manager shell — preview is slow, not frozen", "warn");
    }, 6000);
    void import("three");
    void import("@react-three/fiber");
    import("@/game/GameApp")
      .then((m) => {
        if (cancelled) return;
        window.clearTimeout(watchdog);
        bootOk("shell", `${Math.round(performance.now() - t0)}ms`);
        setApp(() => m.GameApp);
      })
      .catch((err: unknown) => {
        window.clearTimeout(watchdog);
        bootFail("shell", err instanceof Error ? err.message : "shell failed");
        bootUnblock();
      });
    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
    };
  }, []);

  if (!App) return <BootScreen />;
  return <App />;
}
