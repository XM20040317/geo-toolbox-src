import { Suspense, createElement } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { getTool, getToolComponent } from '../tools/registry';
import { Shell, StageBar } from '../app/ui';

export function ToolHost() {
  const { toolId } = useParams<{ toolId: string }>();
  const { state } = useLocation();
  const tool = toolId ? getTool(toolId) : undefined;
  const Comp = toolId ? getToolComponent(toolId) : undefined;

  if (!tool || !Comp) {
    return <Shell><StageBar title="工具不存在" /></Shell>;
  }

  const homePath = typeof state?.atlasSearch === 'string' && state.atlasSearch
    ? `/?${state.atlasSearch}`
    : '/';
  const isClassroomTool = tool.subject === 'common';
  return (
    <Shell workbench={tool.layout === 'workbench'}>
      <StageBar
        title={tool.title}
        backTo={isClassroomTool ? '/subject/common' : homePath}
        backLabel={isClassroomTool ? '课堂辅助' : '地理工具'}
      />
      <Suspense fallback={<div className="hc-loading">加载中…</div>}>
        {createElement(Comp)}
      </Suspense>
    </Shell>
  );
}
