import * as THREE from 'three';
import type { ScenarioId } from './motion';

export function makeTectonicMaterials() {
  const time = { value: 0 };
  const cut = { value: 8 };
  const sea = { value: 0.05 };
  const stage = { value: 0 };
  const scenario = { value: 0 };
  const waterOn = { value: 1 };
  const sectionOn = { value: 1 };
  const signals = { value: 1 };
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 8);
  const land = new THREE.MeshStandardMaterial({
    roughness: 0.93, vertexColors: true, clippingPlanes: [clipPlane],
  });

  const section = new THREE.ShaderMaterial({
    uniforms: { time, cut, sea, stage, scenario, waterOn, sectionOn, signals },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 strata;
      varying vec3 vLocal;
      varying vec3 vStrata;
      void main() {
        vLocal = position;
        vStrata = strata;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, cut, sea, stage, waterOn, sectionOn, signals;
      uniform int scenario;
      varying vec3 vLocal;
      varying vec3 vStrata;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
          mix(hash(i + vec2(0,1)), hash(i + 1.0), u.x), u.y);
      }
      float band(float x, float width) {
        return exp(-pow(x / width, 2.0));
      }

      // Two counter-rotating cells. Traveling streaks follow warped elliptical streamlines.
      float cell(vec2 p, float direction) {
        float radius = length(p);
        float angle = atan(p.y, p.x + 0.0001);
        float spin = angle + direction * time * (0.30 + 0.12 / (0.28 + radius));
        vec2 advected = radius * vec2(cos(spin), sin(spin));
        float eddies = noise(advected * 6.1) + 0.32 * noise(advected * 16.0);
        float ribbons = sin(radius * 17.8 + 1.8 * sin(spin * 3.0) + 2.9 * eddies);
        return smoothstep(0.06, 1.0, radius) * (0.54 * eddies + 0.32 * ribbons);
      }

      void main() {
        if (vLocal.z > cut + 0.001) discard;
        float x = vLocal.x, y = vLocal.y, z = vLocal.z;
        float axis = 0.62 * sin(z * 0.32) + 0.23 * sin(z * 0.88);
        float u = x - axis;
        float grain = noise(vec2(x * 14.1 + z * 4.3, y * 15.7));
        float depth = (vStrata.x - y) / max(vStrata.x - vStrata.y, 0.1);
        if (sectionOn < 0.5 && depth > 0.99) discard;

        float bed = depth * 8.3 + sin(x * 0.57 + z * 0.47) * 0.26
          + 0.23 * noise(vec2(x * 1.45, z * 1.4 + y * 0.8));
        float lamina = smoothstep(0.32, 0.82, sin(bed * 6.283));
        float pale = smoothstep(0.27, 0.8, noise(vec2(bed * 1.15, x * 0.16)));
        vec3 crust = mix(vec3(.25,.133,.068), vec3(.63,.42,.24), pale);
        crust = mix(crust, vec3(.72,.55,.34), lamina * .34);
        crust = mix(crust, vec3(.20,.33,.34) + .15 * lamina, waterOn * .55 * smoothstep(.35, 2.7, sea - vStrata.x));
        crust *= 0.86 + 0.27 * grain;
        crust = mix(crust, vec3(.83,.65,.4), (1.0 - smoothstep(0.01, 0.065, depth)) * .44);

        float center = scenario == 1 ? -6.8 : 0.0;
        vec2 p = vec2((u - center) / 7.8, (y + 7.6) / 3.9);
        p += .13 * vec2(sin(p.y * 3.1 + z * .49), sin(p.x * 4.0 - z * .42));
        float up = scenario >= 2 ? 1.0 : -1.0;
        float a = cell(p + vec2(1.01,0), up);
        float b = cell(p - vec2(1.01,0), -up);
        float flow = mix(a, b, smoothstep(-.36,.36,p.x));
        float plumeX = center + .7 * sin(y * .48 + z * .45 + time * .28);
        float plume = band(u - plumeX, 1.05 + .16 * (-y)) * (scenario >= 2 ? .75 : .26);
        float cooling = .18 * band(abs(p.x) - 1.92, .33);
        float heat = clamp(.28 + .57 * flow + plume * (.45 + stage * .48) - cooling + .07 * grain, 0., 1.);
        vec3 mantle = mix(vec3(.102,.046,.069), vec3(.48,.10,.064), smoothstep(.08,.54,heat));
        mantle = mix(mantle, vec3(1.0,.47,.108), smoothstep(.39,.78,heat));
        mantle = mix(mantle, vec3(1.0,.83,.43), smoothstep(.74,.99,heat));
        mantle *= .79 + .21 * smoothstep(-11.6,-9.6,y);

        if (scenario == 1) {
          float d = y - vStrata.z;
          float lengthMask = smoothstep(-14.,-10.4,u) * (1. - smoothstep(.35,1.35,u));
          float slab = (1.0 - smoothstep(.34,.58,abs(d))) * lengthMask * stage;
          vec3 oceanic = mix(vec3(.16,.24,.30), vec3(.67,.80,.74), smoothstep(.03,.28,d));
          oceanic *= .88 + .24 * grain;
          mantle = mix(mantle, oceanic, slab);
          float conduit = band(u + 5.5 - .55 * sin(y * .68 + z * .68), .32);
          float meltGlow = signals * stage * smoothstep(.35,.92,stage) * smoothstep(-.35,1.2,d);
          float streak = .68 + .32 * sin(y * 3.7 - time * 3.0 + z);
          mantle = mix(mantle, vec3(1.,.48,.12), conduit * meltGlow * streak);
          crust = mix(crust, vec3(1.,.42,.08), .7 * conduit * meltGlow * streak);
        }
        if (scenario >= 2) {
          float fissure = band(u - .2 * sin(y * 1.1 + z), .23) * stage * signals;
          crust = mix(crust, vec3(1.,.47,.14), fissure);
        }
        if (scenario == 3) {
          float fault = abs(abs(u) - (1.1 + stage * 1.25) - depth * .62);
          crust *= 1.0 - .43 * band(fault,.13) * stage;
        }
        vec3 c = mix(crust, mantle, smoothstep(.98,1.015,depth));
        // Fine ink line marks the crust–mantle boundary.
        c *= 1. - .34 * band(depth - 1., .023);
        vec3 n = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
        c *= .84 + .16 * abs(n.z);
        gl_FragColor = vec4(c * c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const water = new THREE.ShaderMaterial({
    uniforms: { time, cut, sea },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, cut, sea;
      varying vec3 vLocal;
      void main() {
        if (vLocal.z > cut + 0.001) discard;
        vec3 n = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
        float top = abs(n.y);
        float x = vLocal.x, z = vLocal.z;
        float waves = sin(x * 4.2 + z * 3.1 + time * 1.5 + sin(z*2.7 - x*2.2))
          * cos(z * 4.6 - x * 1.34 - time * 1.25);
        float glint = smoothstep(.58,.98,waves) * top;
        float depth = smoothstep(0.,4.,sea - vLocal.y);
        vec3 c = mix(vec3(.06,.44,.57), vec3(.012,.18,.30), depth);
        c = mix(c, vec3(.42,.82,.87), glint * .52);
        gl_FragColor = vec4(c, mix(.44, .24, top) + .12 * glint);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
  });

  return { time, cut, sea, stage, scenario, waterOn, sectionOn, signals, clipPlane, land, section, water };
}

export const scenarioNumber: Record<ScenarioId, number> = { 'cc-conv': 0, 'co-conv': 1, 'oo-div': 2, 'cc-div': 3 };
