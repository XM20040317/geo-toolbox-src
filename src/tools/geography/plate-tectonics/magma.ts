import * as THREE from 'three';

/**
 * 岩浆喷发粒子系统。
 * 位置在 CPU 端逐帧更新(保证包围盒正确、不被误剔除),
 * 颜色与大小交给 GPU 着色器(按"冷却程度"从白黄 → 橙 → 暗红)。
 * 单个 THREE.Points = 单 drawcall,400+ 粒子在集成显卡上也流畅。
 */
export type MagmaState = {
  power: number;            // 喷发强度 0..1
  spread: number;           // 喷口宽度
  origin: THREE.Vector3;    // 喷口位置
  ash: boolean;
};

export function makeMagmaSystem(count = 380): THREE.Points {
  const geo = new THREE.BufferGeometry();
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const speed = new Float32Array(count);
  const ang = new Float32Array(count);
  const tilt = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    seed[i] = Math.random();
    speed[i] = 0.4 + Math.random() * 1.0;
    ang[i] = Math.random() * Math.PI * 2;
    tilt[i] = 0.55 + Math.random() * 0.9;      // 上冲高度差异
  }

  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const state: MagmaState = {
    power: 1,
    spread: 1,
    origin: new THREE.Vector3(0, 0, 0),
    ash: false,
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uAsh: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vHeat;
      void main() {
        // 寿命相位(与 CPU 端的位置更新保持一致: uTime * 0.4 + seed)
        float life = fract(uTime * 0.4 + aSeed);
        vHeat = pow(1.0 - life, 0.6);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (7.5 + 17.0 * vHeat) * (19.0 / max(1.0, -mv.z)) * uScale;
      }
    `,
    fragmentShader: /* glsl */`
      varying float vHeat;
      uniform float uAsh;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.06, d);
        // 高温白黄 → 中温橙 → 低温暗红
        vec3 hot  = vec3(1.00, 0.97, 0.80);
        vec3 mid  = vec3(1.00, 0.36, 0.04);
        vec3 cold = vec3(0.46, 0.05, 0.01);
        vec3 col = vHeat > 0.6
          ? mix(mid, hot, (vHeat - 0.6) / 0.4)
          : mix(cold, mid, pow(vHeat / 0.6, 0.8));
        // 边缘略透,中心实 → 像发光的熔滴
        float ash = uAsh * (1.0 - smoothstep(0.18, 0.5, vHeat));
        col = mix(col, vec3(0.40, 0.35, 0.33), ash);
        gl_FragColor = vec4(col, soft * mix(0.72 + vHeat * 0.28, 0.28, ash));
      }
    `,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;

  /** 逐帧更新粒子位置(CPU) + 时间(供 GPU 算颜色) */
  pts.userData.tick = (time: number) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const { power, spread, origin } = state;
    const px = power > 0.01 ? 1 : 0;      // 无喷发时把粒子收到原点(不可见)
    for (let i = 0; i < count; i++) {
      const t = (time * 0.4 + seed[i]) % 1;
      // 抛物线:上冲→回落
      const rise = (5.2 * t - 6.0 * t * t) * tilt[i];
      const rad = speed[i] * t * (0.5 + spread * 0.85);
      const r = rad * power * px;
      pos.setXYZ(
        i,
        origin.x + Math.cos(ang[i]) * r + (state.ash ? t * t * 0.9 : 0),
        origin.y + rise * power * px,
        origin.z + Math.sin(ang[i]) * r,
      );
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
    mat.uniforms.uTime.value = time;
    mat.uniforms.uAsh.value = Number(state.ash);
  };

  /** 供外部设置喷发参数 */
  pts.userData.state = state;
  return pts;
}

/**
 * 火山锥高度场:在喷口处堆积(随时间推移逐渐长高)。
 * 返回 height 修正函数,叠加到板块地形上。
 */
export function makeVolcano(
  cx: number, cz: number,
  radius: number, height: number,
) {
  return (x: number, z: number): number => {
    const d = Math.hypot(x - cx, z - cz);
    if (d > radius) return 0;
    const cone = height * Math.exp(-((d / (radius * 0.52)) ** 2));
    const craterR = radius * 0.22;
    const crater = d < craterR ? height * 0.45 * (1 - d / craterR) : 0;
    return cone - crater;
  };
}
