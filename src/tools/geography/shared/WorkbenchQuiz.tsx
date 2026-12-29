import { useState } from 'react';
import { QuizCard } from './QuizCard';
import { useQuiz, type Question } from './useQuiz';

export function WorkbenchQuiz({ questions }: { questions: readonly Question[] }) {
  const [index, setIndex] = useState(0);
  const quiz = useQuiz();

  return <QuizCard question={questions[index]} quiz={quiz} onNext={() => {
    quiz.reset();
    setIndex((index + 1) % questions.length);
  }} />;
}
