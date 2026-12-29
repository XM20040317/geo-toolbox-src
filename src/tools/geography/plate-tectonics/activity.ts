import * as THREE from 'three';
import { boundaryAt, FLOOR, HALF_DEPTH, ridgeAxis, smooth, ventX, vents, type Geology } from './geology';
import type { SpecimenOptions } from './specimen';

const EARTHQUAKES = 132;
const MELT_DROPS = 22;
const ERUPTION_POINTS = 42;
const COUNT = EARTHQUAKES + MELT_DROPS + vents.length * ERUPTION_POINTS;
const random = (i: number) => THREE.MathUtils.euclideanModulo(Math.sin(i * 128.31 + 18.7) * 43758.5453, 1);
const seeds = Array.from({ length: COUNT }, (_, i) => [random(i * 3), random(i * 3 + 1), random(i * 3 + 2)]);
const fract = (n: number) => n - Math.floor(n);

const shallow = new THREE.Color('#ff6256');
const middle = new THREE.Color('#ffcb68');
const deep = new THREE.Color('#92caff');
const violet = new THREE.Color('#a79afa');
const ash = new THREE.Color('#473e4a');
const lava = new THREE.Color('#ff742f');
const gold = new THREE.Color('#ffc977');

export function makeActivity(pixelRatio: number) {
  const group = new THREE.Group();
  const positions = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = positions.clone();
  const appearance = positions.clone();
  const geometry = new THREE.BufferGeometry().setAttribute('position', positions)
    .setAttribute('color', colors).setAttribute('appearance', appearance);
  const material = new THREE.ShaderMaterial({
    uniforms: { pixelRatio: { value: pixelRatio } },
    depthWrite: false,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float pixelRatio;
      attribute vec3 color;
      attribute vec3 appearance;
      varying vec3 vColor;
      varying vec2 vEffect;
      void main() {
        vColor = color;
        vEffect = appearance.yz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        gl_PointSize = max(1.0, appearance.x * pixelRatio);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec2 vEffect;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float body = (1.0 - smoothstep(.24,1.0,r));
        float ring = smoothstep(.67,.79,r) * (1.0 - smoothstep(.79,.95,r));
        float seismic = 1.0 - step(.5,vEffect.y);
        float smoke = step(1.5,vEffect.y);
        float core = exp(-r*r*9.0);
        float alpha = mix(body * .8, core + .42 * ring, seismic);
        alpha = mix(alpha, body*body*(.89+.11*sin(gl_PointCoord.x*18.0+gl_PointCoord.y*10.0)), smoke);
        if (alpha < .02) discard;
        gl_FragColor = vec4(mix(vColor, vec3(1.0), core * (1.0-smoke) * .62), alpha*vEffect.x);
        #include <colorspace_fragment>
      }
    `,
  });
  const particles = new THREE.Points(geometry, material);
  particles.frustumCulled = false;
  particles.renderOrder = 4;
  group.add(particles);

  const arrowColors = [0xce8b43, 0x24697b];
  const arrows = Array.from({ length: 2 }, (_, index) => new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 3.4, arrowColors[index], 0.95, 0.62,
  ));
  const shafts = arrows.map((arrow, index) => {
    // A solid shaft remains legible on classroom displays.
    arrow.line.visible = false;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.7, 8),
      new THREE.MeshBasicMaterial({ color: arrowColors[index] }));
    shaft.position.y = 1.35;
    arrow.add(shaft);
    group.add(arrow);
    return shaft;
  });
  const vector = new THREE.Vector3();
  const color = new THREE.Color();

  function updateArrows(options: SpecimenOptions, geology: Geology, cut: number) {
    const spreading = options.id.endsWith('-div');
    const z = Math.max(-HALF_DEPTH, cut - 0.85);
    arrows.forEach((arrow, i) => {
      arrow.visible = options.stress;
      const side = i === 0 ? -1 : 1;
      const direction = side * (spreading ? 1 : -1);
      const x = side * (spreading ? 5.8 : 11.2) + boundaryAt(z);
      const y = geology.surface(x + direction * 1.5, z);
      arrow.position.set(x, Math.max(y, options.water ? options.seaLevel : y) + 0.82, z);
      arrow.setDirection(vector.set(direction, 0, 0));
    });
  }

  function update(options: SpecimenOptions, geology: Geology, cut: number, time: number) {
    particles.visible = options.activity;
    if (!options.activity) return;
    const { id, cutaway } = options;
    const subduction = id === 'co-conv';
    const spreading = id.endsWith('-div');
    const developed = subduction ? geology.dip : geology.p;
    const write = (i: number, x: number, y: number, z: number, tint: THREE.Color, size: number, alpha: number, kind: number) => {
      positions.setXYZ(i, x, y, z);
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      appearance.setXYZ(i, size, alpha, kind);
    };

    for (let i = 0; i < EARTHQUAKES; i++) {
      const [a, b, c] = seeds[i];
      const actualZ = (b * 2 - 1) * HALF_DEPTH;
      const z = cut + 0.07;
      const x = boundaryAt(cut) + (subduction ? 1.08 - 9.1 * a : (a - 0.5) * 7.8);
      const y = subduction ? geology.slab(x, cut) + (c - 0.48) * .94 + .15
        : (spreading ? -2.7 : -1.6) - Math.abs(a - 0.5) * (spreading ? 0.95 : 6.7) - 1.05 * c;
      const depth = subduction ? smooth(2.4, 10.8, -y) : 0;
      color.copy(shallow).lerp(middle, smooth(.21, .53, depth)).lerp(deep, smooth(.55, .8, depth))
        .lerp(violet, smooth(.82, 1, depth));
      const age = fract(time * (.38 + .29 * c) + a * 7.73 + b * 12.3);
      const pulse = smooth(0, .105, age) * (1 - smooth(.14, .49, age));
      const alongSlice = 1 - smooth(.12, 1.6, Math.abs(actualZ - cut));
      const alpha = cutaway && y > FLOOR + .25 ? pulse * alongSlice * developed : 0;
      write(i, x, y, z + c * .015, color, 7 + age * 25, alpha, 0);
    }

    for (let n = 0; n < MELT_DROPS; n++) {
      const i = EARTHQUAKES + n;
      const [a, b, c] = seeds[i];
      const age = fract(time * (0.21 + .13 * b) + a);
      const sourceX = (id === 'oo-div' ? ridgeAxis(cut) : boundaryAt(cut)) - (subduction ? 6.6 : 0);
      const sourceY = subduction ? Math.max(FLOOR + .7, geology.slab(sourceX, cut) + .73) : FLOOR + .75;
      const x = sourceX + (subduction ? age * 1.08 : 0) + Math.sin(age * 5.7 + b * 6.3 + cut * .67) * (.68 - age * .48);
      const top = geology.surface(x, cut);
      const y = THREE.MathUtils.lerp(sourceY, top - .2, age);
      const alpha = cutaway && (subduction || spreading)
        ? smooth(0, .13, age) * (1 - smooth(.82, 1, age)) * (subduction ? geology.melt : geology.p) : 0;
      color.copy(lava).lerp(gold, c);
      write(i, x, y, cut + .035 + c * .012, color, 6 + 12 * c, alpha * .88, 1);
    }

    for (let n = 0; n < vents.length; n++) {
      const vent = vents[n];
      const x = ventX(vent);
      const mouth = geology.surface(x, vent.z);
      for (let m = 0; m < ERUPTION_POINTS; m++) {
        const i = EARTHQUAKES + MELT_DROPS + n * ERUPTION_POINTS + m;
        const [a, b, c] = seeds[i];
        const ember = m < 12;
        const age = fract(time * (ember ? .74 : .29) + a);
        const fade = smooth(0, .1, age) * (1 - smooth(.4, 1, age));
        const fan = age * (.39 + .79 * c);
        const z = vent.z + (b - .5) * fan * 1.9 + age * .25;
        const y = mouth + (ember ? age * (5 - age * 4.7) : age * (1.7 + 1.2 * c));
        const alpha = subduction && vent.z <= cut && z <= cut ? fade * geology.melt * (ember ? .91 : .33) : 0;
        color.copy(ember ? lava : ash).lerp(ember ? gold : exposedAsh, b);
        write(i, x + (c - .5) * fan + age * age * .7, y, z, color, ember ? 4 + 5 * b : 11 + fan * 40, alpha, ember ? 1 : 2);
      }
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    appearance.needsUpdate = true;
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
    shafts.forEach((shaft) => { shaft.geometry.dispose(); shaft.material.dispose(); });
    // ArrowHelper instances share their built-in geometries.
    arrows.forEach((arrow) => {
      for (const material of [arrow.line.material, arrow.cone.material].flat()) material.dispose();
    });
  }

  return { group, update, updateArrows, dispose };
}

const exposedAsh = new THREE.Color('#8d8580');
