import { useEffect, useRef } from 'react';

export function useClassroomEffects() {
  const audio = useRef<AudioContext | null>(null);
  const timers = useRef(new Set<number>());

  function getAudio() {
    const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return audio.current ?? (audio.current = new Context());
  }

  function later(callback: () => void, delay: number) {
    const pending = timers.current;
    const timer = window.setTimeout(() => {
      pending.delete(timer);
      callback();
    }, delay);
    pending.add(timer);
    return timer;
  }

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
      void audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, []);

  return { getAudio, later };
}
