import { useRef } from 'react';
import * as THREE from 'three';
import { GlobeCore, latLonToVec3 } from '../../../engines/three/GlobeCore';
import type { GlobeSceneContext } from '../../../engines/three/GlobeCore';
import { disposeOverlay } from '../shared/globeOverlays';
import { makeBeltLines, makePlateBoundaries, makePlateTint } from './earthTexture';
import { PLATES, plateAt } from './plates';
import { makeLabel } from './scene3d';

export function Globe3D({ showBelts, showPlates, highlight, autoRotate, onPick }: {
  showBelts: boolean; showPlates: boolean; highlight: string | null; autoRotate: boolean;
  onPick: (id: string) => void;
}) {
  const layers = useRef<{
    tint: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
    belts: THREE.Group;
    highlight: string | null;
  } | null>(null);

  function onSceneReady({ globeGroup }: GlobeSceneContext) {
    const group = new THREE.Group();
    const tint = new THREE.Mesh(new THREE.SphereGeometry(1.003, 128, 80),
      new THREE.MeshBasicMaterial({ map: makePlateTint(highlight), transparent: true, depthWrite: false }));
    const belts = makeBeltLines();
    const labels = PLATES.map((plate) => {
      const [lon, lat] = plate.labelAt;
      const label = makeLabel(plate.name, '#ffffff', true, 0.115);
      label.position.copy(latLonToVec3(lat, lon, 1.026));
      return label;
    });
    group.add(tint, makePlateBoundaries(), belts, ...labels);
    globeGroup.add(group);
    layers.current = { tint, belts, highlight };
    return () => {
      tint.material.map?.dispose();
      for (const label of labels) {
        label.material.map?.dispose();
        label.material.dispose();
      }
      disposeOverlay(group);
      layers.current = null;
    };
  }

  return <GlobeCore autoRotateSpeed={autoRotate ? 0.18 : 0} onGlobeClick={(lat, lon) => onPick(plateAt(lon, lat))}
    onSceneReady={onSceneReady} onFrame={() => {
      const current = layers.current;
      if (!current) return;
      current.belts.visible = showBelts;
      current.tint.visible = showPlates;
      if (showPlates && current.highlight !== highlight) {
        current.tint.material.map?.dispose();
        current.tint.material.map = makePlateTint(highlight);
        current.highlight = highlight;
      }
    }} />;
}
