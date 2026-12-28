import { useState, useEffect, useCallback, useRef } from "react";
import { read, save } from "../saves";

// Only a live voice turn can start a transition. Restoring a saved mark,
// replaying, changing screens or putting the tablet away cannot start one.
export function useFlow() {
  const [auto, enable] = useState(() => read<unknown>("adventure.auto", true) !== false);
  const [pending, setPending] = useState(false);
  const [countdown, showTime] = useState(0);
  const serial = useRef(0);
  const timer = useRef<number>();
  const stay = useCallback(() => {
    serial.current++;
    window.clearTimeout(timer.current);
    setPending(false);
    showTime(0);
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stay();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stay);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stay);
      serial.current++;
      window.clearTimeout(timer.current);
    };
  }, [stay]);
  function toggle() {
    stay();
    save("adventure.auto", !auto);
    enable(!auto);
  }
  function follow(feedback: Promise<void>, next: () => void, helped = false) {
    stay();
    if (!auto || document.hidden) return;
    const turn = serial.current,
      start = performance.now();
    setPending(true);
    const after = () => {
      if (turn !== serial.current || document.hidden) return;
      // Leave time to listen back even with sound turned off. An award
      // never cuts off the child's own recording or the friend's voice.
      const duration = Math.max(helped ? 1700 : 720, (helped ? 3350 : 2350) - (performance.now() - start));
      showTime(Math.ceil(duration));
      timer.current = window.setTimeout(() => {
        if (turn !== serial.current || document.hidden) return;
        stay();
        next();
      }, duration);
    };
    void feedback.then(after, after);
  }
  return { auto, toggle, stay, follow, action: pending ? { stay, countdown } : undefined };
}
