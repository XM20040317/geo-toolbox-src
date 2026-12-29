import * as THREE from 'three';

export function makeLabel(text: string, color = '#2C3E50', depthTest = false, worldHeight?: number): THREE.Sprite {
  // 参数与成熟教学实现保持一致: 粗体、无描边、字号与内边距成固定比例
  const FS = 46;
  const PAD = 16;
  const FONT = `bold ${FS}px "PingFang SC","Microsoft YaHei",sans-serif`;

  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d')!;
  ctx.font = FONT;
  const tw = ctx.measureText(text).width;
  canvas.width = Math.ceil(tw + PAD * 2);
  canvas.height = Math.ceil(FS + PAD * 2);

  // 注意:设置 canvas 尺寸会重置上下文,需重新设字体
  ctx = canvas.getContext('2d')!;
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  // 轻微阴影:在复杂球面底图上保持可读(比描边柔和)
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = color;
  ctx.fillText(text, PAD, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest, depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  if (worldHeight) {
    sprite.scale.set((canvas.width / canvas.height) * worldHeight, worldHeight, 1);
  } else {
    sprite.scale.set(canvas.width / 44, canvas.height / 44, 1);
  }
  return sprite;
}
