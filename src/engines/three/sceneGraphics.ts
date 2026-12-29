import * as THREE from 'three';

export function sceneLabel(text: string, color: string, scale = 1) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 36px system-ui, sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width + 40);
  canvas.height = 62;
  ctx.font = font;
  ctx.fillStyle = '#142b37';
  ctx.beginPath();
  ctx.roundRect(2, 2, canvas.width - 4, 58, 14);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvas.width / 2, 31);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false }));
  label.scale.set(canvas.width / 125 * scale, canvas.height / 125 * scale, 1);
  label.renderOrder = 10;
  return label;
}

export function surfaceLine(points: THREE.Vector3[], color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, opacity, transparent: opacity < 1 }),
  );
}

export function disposeSceneGraphics(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
      geometries.add(object.geometry);
      const objectMaterials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    } else if (object instanceof THREE.Sprite) {
      materials.add(object.material);
    }
  });
  for (const material of materials) {
    if ('map' in material && material.map instanceof THREE.Texture) textures.add(material.map);
    material.dispose();
  }
  textures.forEach((texture) => texture.dispose());
  geometries.forEach((geometry) => geometry.dispose());
  root.removeFromParent();
}
