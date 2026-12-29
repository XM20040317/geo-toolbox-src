import { useEffect, useRef, useState } from 'react';
import { ControlButton } from '../shared/WorkbenchControls';
import './ReferenceAtlas.css';

const initial = { scale: 1, x: 0, y: 0 };

export function ReferenceAtlas({ image, title }: { image: string; title: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [view, setView] = useState(initial);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const x = event.clientX - bounds.left - bounds.width / 2;
      const y = event.clientY - bounds.top - bounds.height / 2;
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1);
      setView((old) => {
        const scale = Math.max(1, Math.min(8, old.scale * Math.exp(-delta * 0.002)));
        const ratio = scale / old.scale;
        return scale === 1 ? initial : { scale, x: x + (old.x - x) * ratio, y: y + (old.y - y) * ratio };
      });
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, []);

  return <section className="atlas-reference" aria-label={title + '高清图谱'}>
    <div className="atlas-reference__viewport" ref={viewport}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const last = drag.current;
        if (last?.id !== event.pointerId) return;
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        setView((old) => ({ ...old, x: old.x + dx, y: old.y + dy }));
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <img src={import.meta.env.BASE_URL + image} alt={title} draggable={false}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
    </div>
    <div className="atlas-reference__controls geo-tool-controls">
      <ControlButton onClick={() => setView(initial)}>重置图谱</ControlButton>
      <output aria-label="图谱缩放">{Math.round(view.scale * 100)}%</output>
    </div>
  </section>;
}
