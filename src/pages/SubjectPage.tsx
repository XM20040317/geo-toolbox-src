import { useParams } from 'react-router-dom';
import { getSubject } from '../core/subjects';
import { toolsBySubject } from '../tools/registry';
import { AtlasToolList, Shell, StageBar } from '../app/ui';

export function SubjectPage() {
  const { subjectId } = useParams<{ subjectId: string }>();
  const subject = subjectId ? getSubject(subjectId) : undefined;
  const tools = subjectId ? toolsBySubject(subjectId) : [];

  if (!subject) {
    return <Shell><StageBar title="未找到工具分类" /></Shell>;
  }

  return (
    <Shell>
      <StageBar title={subject.name} />
      <AtlasToolList tools={tools} />
    </Shell>
  );
}
