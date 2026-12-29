import type { SubjectId } from './types';

export type Subject = { id: SubjectId; name: string; icon: string; accent: string };

/** 学科元数据。首页右侧“课堂辅助”入口与工具返回路径按此展示。 */
export const subjects: Subject[] = [
  { id: 'common',    name: '课堂辅助', icon: 'tools', accent: '#0F5C6E' },
  { id: 'geography', name: '地理',     icon: 'world', accent: '#0F5C6E' },
];

export const getSubject = (id: string): Subject | undefined =>
  subjects.find((s) => s.id === id);
