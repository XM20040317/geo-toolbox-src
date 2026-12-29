import { useRef } from 'react';
import * as THREE from 'three';
import { GlobeCore, latLonToVec3 } from '../../../engines/three/GlobeCore';
import type { GlobeHandle, GlobeSceneContext } from '../../../engines/three/GlobeCore';
import type { Ref } from 'react';
import { disposeOverlay, globePin, greatCircleKm, placePin } from '../shared/globeOverlays';
import { makeBeltLines, makePlateBoundaries, makePlateTint } from './earthTexture';
import { PLATES, plateAt } from './plates';
import { makeLabel } from './globeLabel';
import { boundaryKinds, landmarks, loadBoundaries, motionArrows, plateAnchors } from './pb2002';

export function Globe3D({ globeRef, showBelts, showPlates, highlight, autoRotate, onPick, onLandmark }: {
  globeRef: Ref<GlobeHandle>;
  showBelts: boolean; showPlates: boolean; highlight: string | null; autoRotate: boolean;
  onPick: (id: string) => void;
  onLandmark: (landmark: (typeof landmarks)[number]) => void;
}) {
  const layers = useRef<{
    tint: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
    belts: THREE.Group;
    highlight: string | null;
    animate: (time: number) => void;
    time: number;
  } | null>(null);

  function onSceneReady({ globeGroup, camera }: GlobeSceneContext) {
    const group = new THREE.Group();
    const tint = new THREE.Mesh(new THREE.SphereGeometry(1.003, 128, 80),
      new THREE.MeshBasicMaterial({ map: makePlateTint(highlight), transparent: true, depthWrite: false }));
    const belts = makeBeltLines();
    const labels = PLATES.map((plate) => {
      const { lon, lat } = plateAnchors[plate.id];
      const label = makeLabel(plate.name, '#ffffff', true, 0.115);
      label.position.copy(latLonToVec3(lat, lon, 1.026));
      return label;
    });
    const pins = landmarks.map((point) => {
      const pin = globePin(new THREE.Color(boundaryKinds[point.kind].color).getHex(), 0.015);
      placePin(pin, point);
      return pin;
    });
    const controller = new AbortController();
    loadBoundaries(controller.signal).then((boundaries) => {
      if (controller.signal.aborted) {
        for (const line of boundaries) { line.geometry.dispose(); line.material.dispose(); }
      } else group.add(...boundaries);
    }).catch(() => { if (!controller.signal.aborted) group.add(makePlateBoundaries()); });
    const arrows = new THREE.Group();
    group.add(tint, belts, arrows, ...labels, ...pins);
    globeGroup.add(group);
    const focus = (highlight && plateAnchors[highlight]) || { lat: 16, lon: -146 };
    camera.position.copy(latLonToVec3(focus.lat, focus.lon, 3.7));
    camera.lookAt(0, 0, 0);
    layers.current = { tint, belts, highlight, animate: motionArrows(arrows), time: 0 };
    return () => {
      controller.abort();
      tint.material.map?.dispose();
      for (const label of labels) {
        label.material.map?.dispose();
        label.material.dispose();
      }
      disposeOverlay(group);
      layers.current = null;
    };
  }

  return <GlobeCore ref={globeRef} autoRotateSpeed={autoRotate ? 0.18 : 0} onGlobeClick={(lat, lon) => {
    const pin = landmarks.find((point) => greatCircleKm(point, { lat, lon }) < 310);
    if (pin) onLandmark(pin);
    else onPick(plateAt(lon, lat));
  }}
    onSceneReady={onSceneReady} onFrame={(_, dt) => {
      const current = layers.current;
      if (!current) return;
      current.belts.visible = showBelts;
      current.tint.visible = showPlates;
      current.time += dt;
      current.animate(current.time);
      if (showPlates && current.highlight !== highlight) {
        current.tint.material.map?.dispose();
        current.tint.material.map = makePlateTint(highlight);
        current.highlight = highlight;
      }
    }} />;
}
