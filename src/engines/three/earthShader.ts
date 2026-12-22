import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import * as THREE from 'three';
import { worldTopology } from '../worldTopology';

const WIDTH = 2048;
const HEIGHT = 1024;

function makeCanvasContext(readPixels = false) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: readPixels });
  if (!context) throw new Error('Earth textures require a 2D canvas context.');
  return context;
}

/** Build both equirectangular maps from the bundled coastline and synthetic surface detail. */
export function makeEarthTextures() {
  const land = makeCanvasContext(true);
  const projection = geoEquirectangular().scale(WIDTH / (2 * Math.PI)).translate([WIDTH / 2, HEIGHT / 2]);
  const draw = geoPath(projection, land);
  land.fillStyle = '#fff';
  for (const outline of feature(worldTopology, worldTopology.objects.land).features) {
    land.beginPath();
    draw(outline);
    land.fill('evenodd');
  }
  const landPixels = land.getImageData(0, 0, WIDTH, HEIGHT).data;

  const shelf = makeCanvasContext(true);
  shelf.filter = 'blur(10px)';
  // Wrap the mask so the continental shelf is continuous across the antimeridian.
  for (const offset of [-WIDTH, 0, WIDTH]) shelf.drawImage(land.canvas, offset, 0);
  const shelfPixels = shelf.getImageData(0, 0, WIDTH, HEIGHT).data;

  const surface = makeCanvasContext();
  const night = makeCanvasContext();
  const dayImage = surface.createImageData(WIDTH, HEIGHT);
  const nightImage = night.createImageData(WIDTH, HEIGHT);
  let seed = 184079;

  for (let y = 0, i = 0; y < HEIGHT; y++) {
    const lat = Math.PI * (0.5 - (y + 0.5) / HEIGHT);
    const latitude = Math.abs(lat) * 180 / Math.PI;
    const polar = THREE.MathUtils.smoothstep(latitude, 63, 83);
    for (let x = 0; x < WIDTH; x++, i += 4) {
      const lon = 2 * Math.PI * ((x + 0.5) / WIDTH - 0.5);
      const landFraction = landPixels[i + 3] / 255;
      const shallowWater = Math.min(1, shelfPixels[i + 3] / 120);
      const warp = Math.sin(lon * 5 - lat * 7) + 0.5 * Math.sin(lon * 11 + lat * 16);
      const broad = 0.55 * Math.sin(lon * 7 + lat * 11 + warp) + 0.45 * Math.cos(lon * 13 - lat * 19 + warp);
      const fine = 0.55 * Math.sin(lon * 67 + lat * 37 + warp * 7) + 0.45 * Math.sin(lat * 91 - lon * 43 + broad * 5);
      const ridge = Math.pow(1 - Math.abs(Math.sin(lon * 9 + lat * 13 + warp * 1.8)), 3);
      const elevation = THREE.MathUtils.smoothstep(0.34 * ridge + 0.42 * broad + 0.12 * fine, 0.12, 0.69);
      const dryBelt = 1 - THREE.MathUtils.smoothstep(Math.abs(latitude - 26), 2, 20);
      const dryness = dryBelt * (0.48 + 0.45 * Math.cos(lon - 0.5));
      const snow = Math.max(polar, elevation * THREE.MathUtils.smoothstep(latitude, 32, 62) * 0.8);

      const landR = THREE.MathUtils.lerp(55 + 126 * dryness + 49 * elevation + 7 * fine, 222, snow);
      const landG = THREE.MathUtils.lerp(106 + 41 * dryness + 21 * elevation + 7 * fine, 238, snow);
      const landB = THREE.MathUtils.lerp(70 + 23 * dryness + 16 * elevation + 6 * fine, 243, snow);
      dayImage.data[i] = THREE.MathUtils.lerp(11 + 17 * shallowWater + 9 * polar + 3 * broad, landR, landFraction);
      dayImage.data[i + 1] = THREE.MathUtils.lerp(47 + 62 * shallowWater + 9 * polar + 8 * broad, landG, landFraction);
      dayImage.data[i + 2] = THREE.MathUtils.lerp(91 + 39 * shallowWater + 18 * polar + 9 * broad, landB, landFraction);
      dayImage.data[i + 3] = 255;

      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const settlement = (1 - polar) * (1 - elevation * 0.65) * (1 - dryness * 0.72);
      const clusters = THREE.MathUtils.smoothstep(broad + fine * 0.45, 0.08, 0.98);
      const lights = settlement * (shallowWater * 0.15 + clusters * 0.18);
      const spark = seed / 4294967296 < lights * 0.32 ? 0.48 + lights * 2 : 0;
      // Pack the ocean mask and light intensity into the red and green channels.
      nightImage.data[i] = 255 * (1 - landFraction);
      nightImage.data[i + 1] = 255 * landFraction * (lights * 0.27 + spark);
      nightImage.data[i + 3] = 255;
    }
  }

  surface.putImageData(dayImage, 0, 0);
  night.putImageData(nightImage, 0, 0);
  const dayTexture = new THREE.CanvasTexture(surface.canvas);
  dayTexture.colorSpace = THREE.SRGBColorSpace;
  const nightTexture = new THREE.CanvasTexture(night.canvas);
  dayTexture.wrapS = nightTexture.wrapS = THREE.RepeatWrapping;
  return { dayTexture, nightTexture };
}

const globeVertexShader = /* glsl */`
  varying vec3 worldPosition;
  varying vec3 worldNormal;
  varying vec2 surfaceUv;

  void main() {
    surfaceUv = uv;
    worldNormal = mat3(modelMatrix) * normal;
    vec4 world = modelMatrix * vec4(position, 1.0);
    worldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export function makeEarthMaterial(dayTexture: THREE.Texture, nightTexture: THREE.Texture, sunDirection: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: {
      dayMap: { value: dayTexture },
      nightMap: { value: nightTexture },
      sunDirection: { value: sunDirection },
    },
    vertexShader: globeVertexShader,
    fragmentShader: /* glsl */`
      uniform sampler2D dayMap;
      uniform sampler2D nightMap;
      uniform vec3 sunDirection;
      varying vec3 worldPosition;
      varying vec3 worldNormal;
      varying vec2 surfaceUv;

      void main() {
        vec3 n = normalize(worldNormal);
        vec3 viewDir = normalize(cameraPosition - worldPosition);
        float sunAngle = dot(n, sunDirection);
        // The sun is below the horizon in the twilight band.
        float daylight = smoothstep(-0.105, 0.10, sunAngle);
        float twilight = smoothstep(-0.20, -0.015, sunAngle) * (1.0 - smoothstep(0.0, 0.15, sunAngle));
        vec3 albedo = texture2D(dayMap, surfaceUv).rgb;
        vec2 night = texture2D(nightMap, surfaceUv).rg;
        float lambert = max(0.0, sunAngle);
        float glint = pow(max(0.0, dot(reflect(-sunDirection, n), viewDir)), 68.0);

        vec3 dark = albedo * vec3(0.032, 0.055, 0.095) + vec3(0.002, 0.004, 0.01);
        dark += night.g * night.g * vec3(1.0, 0.57, 0.21) * 1.2;
        vec3 lit = albedo * (0.39 + 0.84 * lambert);
        lit += night.r * glint * smoothstep(0.0, 0.24, sunAngle) * vec3(0.44, 0.59, 0.68);
        vec3 color = mix(dark, lit, daylight) + twilight * vec3(0.13, 0.039, 0.017);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function makeAtmosphereMaterial(sunDirection: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: { sunDirection: { value: sunDirection } },
    vertexShader: globeVertexShader,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fragmentShader: /* glsl */`
      uniform vec3 sunDirection;
      varying vec3 worldPosition;
      varying vec3 worldNormal;

      void main() {
        vec3 viewDir = normalize(cameraPosition - worldPosition);
        vec3 n = normalize(worldNormal);
        float viewCos = abs(dot(n, viewDir));
        float sunCos = dot(sunDirection, viewDir);
        float rayleighPhase = 0.75 * (1.0 + sunCos * sunCos);
        // Approximate optical path length through a thin spherical atmosphere.
        float limb = smoothstep(0.0, 0.22, viewCos) * (1.0 - smoothstep(0.24, 0.52, viewCos));
        float litAir = smoothstep(-0.30, 0.38, dot(n, sunDirection));
        gl_FragColor = vec4(vec3(0.11, 0.34, 0.83), limb * rayleighPhase * (0.08 + 0.64 * litAir));
        #include <colorspace_fragment>
      }
    `,
  });
}
