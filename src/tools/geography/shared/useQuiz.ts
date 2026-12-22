import { useState } from 'react';

export interface Question {
  prompt: string;
  options: readonly string[];
  answer: string;
  explanation: string;
}

export function useQuiz() {
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  function answer(value: string, expected: string) {
    if (picked !== null) return;
    setPicked(value);
    setScore(({ right, total }) => ({ right: right + Number(value === expected), total: total + 1 }));
  }

  return { picked, score, answer, reset: () => setPicked(null) };
}
