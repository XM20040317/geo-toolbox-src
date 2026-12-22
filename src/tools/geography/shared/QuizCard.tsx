import { ControlButton } from './WorkbenchControls';
import type { Question, useQuiz } from './useQuiz';

export function QuizCard({ question, quiz, onNext }: {
  question: Question; quiz: ReturnType<typeof useQuiz>; onNext: () => void;
}) {
  const { picked, score, answer } = quiz;
  return (
    <div className="geo-tool-quiz">
      <div className="geo-tool-quiz-heading"><strong>课堂练习</strong><span>得分 {score.right} / {score.total}</span></div>
      <p>{question.prompt}</p>
      <div className="geo-tool-options">
        {question.options.map((option) => (
          <button type="button" className="geo-tool-button" key={option} disabled={picked !== null}
            data-grade={picked === null ? undefined : option === question.answer ? 'correct' : option === picked ? 'incorrect' : undefined}
            onClick={() => answer(option, question.answer)}>{option}</button>
        ))}
      </div>
      {picked !== null && <p role="status"><strong>{picked === question.answer ? '回答正确。' : `正确答案是${question.answer}。`}</strong>{question.explanation}</p>}
      <ControlButton onClick={onNext} disabled={picked === null}>下一题</ControlButton>
    </div>
  );
}
