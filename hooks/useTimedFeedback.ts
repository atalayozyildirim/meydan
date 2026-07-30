"use client";

import { useEffect, useRef, useState } from "react";

export function useTimedFeedback(timeoutMs = 3200) {
  const [feedback, setFeedback] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showFeedback(message: string) {
    setFeedback(message);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setFeedback("");
      timerRef.current = null;
    }, timeoutMs);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { feedback, setFeedback, showFeedback };
}
