import type { SubjectId } from './types';

export type Subject = { id: SubjectId; name: string; icon: string; accent: string };

/** 学科元数据。首页学科箱按此顺序展示,通用与各学科同级。 */
export const subjects: Subject[] = [
  { id: 'common',    name: '通用',     icon: 'tools',          accent: '#FF6B6B' },
  { id: 'geography', name: '地理',     icon: 'world',          accent: '#1D9E75' },
];

export const getSubject = (id: string): Subject | undefined =>
  subjects.find((s) => s.id === id);
