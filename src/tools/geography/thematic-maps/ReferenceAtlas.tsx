import { useEffect, useRef, useState } from 'react';
import { ControlButton } from '../shared/WorkbenchControls';
import './ReferenceAtlas.css';

const initial = { scale: 1, x: 0, y: 0 };

function constrain(element: HTMLDivElement, view: typeof initial) {
  const image = element.querySelector('img');
  if (!image?.naturalWidth || view.scale === 1) return initial;
  const fit = Math.min(image.clientWidth / image.naturalWidth, image.clientHeight / image.naturalHeight);
  const xLimit = Math.max(0, (view.scale * image.naturalWidth * fit - image.clientWidth) / 2);
  const yLimit = Math.max(0, (view.scale * image.naturalHeight * fit - image.clientHeight) / 2);
  return {
    scale: view.scale,
    x: Math.max(-xLimit, Math.min(xLimit, view.x)),
    y: Math.max(-yLimit, Math.min(yLimit, view.y)),
  };
}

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
        return constrain(element, { scale, x: x + (old.x - x) * ratio, y: y + (old.y - y) * ratio });
      });
    };
    const observer = new ResizeObserver(() => setView((old) => constrain(element, old)));
    observer.observe(element);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
    };
  }, []);

  return <section className="atlas-reference" aria-label={title + '高清图谱'}>
    <div className="atlas-reference__viewport" ref={viewport}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const last = drag.current;
        if (last?.id !== event.pointerId) return;
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        const element = event.currentTarget;
        setView((old) => constrain(element, { ...old, x: old.x + dx, y: old.y + dy }));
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
