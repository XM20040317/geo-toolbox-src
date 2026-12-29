import { useRef, useState } from 'react';

export interface Question {
  prompt: string;
  options: readonly string[];
  answer: string;
  explanation: string;
}

export function useQuiz() {
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const answered = useRef(false);

  function answer(value: string, expected: string) {
    if (answered.current) return;
    answered.current = true;
    setPicked(value);
    setScore(({ right, total }) => ({ right: right + Number(value === expected), total: total + 1 }));
  }

  function reset() {
    answered.current = false;
    setPicked(null);
  }

  function restart() {
    reset();
    setScore({ right: 0, total: 0 });
  }

  return { picked, score, answer, reset, restart };
}
