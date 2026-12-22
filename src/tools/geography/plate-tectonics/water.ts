import * as THREE from 'three';

/**
 * 海面材质: 半透明 + 顶点波浪动画 + 随时间流动的法线扰动。
 * 刻意保持"能看清水下" —— 教学上要看到海沟、俯冲板片。
 */
export function makeSeaMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x3E8FB5,
    transparent: true,
    opacity: 0.52,
    roughness: 0.12,
    metalness: 0.0,
    transmission: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,          // 避免遮挡水下地形
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uAmp = { value: 1 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;')
      .replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        // 两组错开的波,叠加出不像规则的起伏
        transformed.z += sin(position.x * 0.62 + uTime * 1.35) * 0.06 * uAmp;
        transformed.z += sin(position.y * 0.94 + uTime * 1.95) * 0.038 * uAmp;
        transformed.z += sin((position.x + position.y) * 0.41 + uTime * 0.9) * 0.03 * uAmp;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <dithering_fragment>', /* glsl */`
        #include <dithering_fragment>
        // 细微的波光条纹,增加"水"的活性
        float shimmer = sin(vViewPosition.x * 3.2 + uTime * 2.4) * 0.5 + 0.5;
        gl_FragColor.rgb += vec3(0.05, 0.07, 0.08) * shimmer * 0.5;
      `);
    mat.userData.shader = shader;
  };

  mat.userData.tick = (t: number) => {
    const sh = mat.userData.shader;
    if (sh) sh.uniforms.uTime.value = t;
  };
  return mat;
}

/**
 * 陆地材质: 注入海平面 uniform。
 *  高程 < 海平面 → 偏青蓝并压暗(水下)
 *  高程 ≈ 海平面 → 过渡成沙滩色
 * 这样海平面变化时,淹没范围由【地形高度】决定,海岸线自然跟随。
 */
export function makeLandMaterial(
  base: THREE.MeshStandardMaterial,
  seaLevel: number,
): THREE.MeshStandardMaterial {
  base.onBeforeCompile = (shader) => {
    shader.uniforms.uSea = { value: seaLevel };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      // 用【世界坐标】高度判断淹没:板块 mesh 本身可能有 y 偏移
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\nvHeight = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSea;\nvarying float vHeight;')
      .replace('#include <dithering_fragment>', /* glsl */`
        #include <dithering_fragment>
        float depth = uSea - vHeight;               // >0 表示在水下
        if (depth > 0.0) {
          float k = clamp(depth / 1.3, 0.0, 1.0);
          // 水下: 越深越偏青蓝、越暗
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.15, 0.32, 0.42), k * 0.86);
          gl_FragColor.rgb *= 1.0 - k * 0.38;
        } else if (depth > -0.30) {
          // 岸边过渡带: 沙滩色
          float s = 1.0 + depth / 0.30;             // 0..1
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.87, 0.79, 0.58), s * 0.62);
        }
      `);
    base.userData.shader = shader;
  };
  return base;
}

/** 更新海平面(供滑块调用) */
export function setSeaLevel(mat: THREE.Material, level: number) {
  const sh = (mat as THREE.Material & { userData: { shader?: { uniforms: Record<string, { value: number }> } } }).userData.shader;
  if (sh?.uniforms?.uSea) sh.uniforms.uSea.value = level;
}
