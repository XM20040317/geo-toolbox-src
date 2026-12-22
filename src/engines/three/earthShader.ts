import { geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import * as THREE from 'three';
import { worldTopology } from '../worldTopology';

const WIDTH = 2048;
const HEIGHT = 1024;

export type EarthTextureKey = 'day' | 'bump' | 'night' | 'clouds';

const EARTH_TEXTURE_FILES: Record<EarthTextureKey, string> = {
  day: 'day.webp',
  bump: 'bump.webp',
  night: 'night.webp',
  clouds: 'clouds.webp',
};

/** Local, offline texture path resolved against Vite's deployment base URL. */
export function earthTextureUrl(key: EarthTextureKey) {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${base}textures/earth/${EARTH_TEXTURE_FILES[key]}`;
}

function makeCanvasContext(width = WIDTH, height = HEIGHT, readPixels = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: readPixels });
  if (!context) throw new Error('Earth textures require a 2D canvas context.');
  return context;
}

function hashNoise(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const n000 = hashNoise(xi, yi, zi), n100 = hashNoise(xi + 1, yi, zi);
  const n010 = hashNoise(xi, yi + 1, zi), n110 = hashNoise(xi + 1, yi + 1, zi);
  const n001 = hashNoise(xi, yi, zi + 1), n101 = hashNoise(xi + 1, yi, zi + 1);
  const n011 = hashNoise(xi, yi + 1, zi + 1), n111 = hashNoise(xi + 1, yi + 1, zi + 1);
  const x00 = n000 + (n100 - n000) * u, x10 = n010 + (n110 - n010) * u;
  const x01 = n001 + (n101 - n001) * u, x11 = n011 + (n111 - n011) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}

function fbmClouds(px: number, py: number, pz: number) {
  let value = 0, amplitude = 0.55, frequency = 1.7;
  for (let octave = 0; octave < 5; octave++) {
    value += amplitude * valueNoise3(px * frequency, py * frequency, pz * frequency);
    frequency *= 2.08;
    amplitude *= 0.5;
  }
  return value;
}

/** Procedural FBM cloud cover used before clouds.webp loads (or if it is missing). */
function makeFallbackClouds() {
  const width = 512, height = 256;
  const clouds = makeCanvasContext(width, height);
  const image = clouds.createImageData(width, height);
  for (let y = 0, i = 0; y < height; y++) {
    const lat = Math.PI * (0.5 - (y + 0.5) / height);
    const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
    for (let x = 0; x < width; x++, i += 4) {
      const lon = 2 * Math.PI * (x + 0.5) / width;
      const px = cosLat * Math.cos(lon) * 2.15, py = sinLat * 2.15, pz = cosLat * Math.sin(lon) * 2.15;
      const noise = fbmClouds(px, py, pz);
      const latitudeBand = 0.82 + 0.18 * Math.cos(lat * 2.6);
      const coverage = Math.min(1, THREE.MathUtils.smoothstep(noise * latitudeBand, 0.43, 0.7) * 0.92
        + Math.pow(THREE.MathUtils.smoothstep(noise, 0.54, 0.86), 2) * 0.2);
      const channel = Math.round(coverage * 255);
      image.data[i] = channel;
      image.data[i + 1] = channel;
      image.data[i + 2] = channel;
      image.data[i + 3] = 255;
    }
  }
  clouds.putImageData(image, 0, 0);
  return clouds.canvas;
}

/** Build all four equirectangular maps from the bundled coastline and synthetic surface detail. */
export function makeEarthTextures() {
  const land = makeCanvasContext(WIDTH, HEIGHT, true);
  const projection = geoEquirectangular().scale(WIDTH / (2 * Math.PI)).translate([WIDTH / 2, HEIGHT / 2]);
  const draw = geoPath(projection, land);
  land.fillStyle = '#fff';
  for (const outline of feature(worldTopology, worldTopology.objects.land).features) {
    land.beginPath();
    draw(outline);
    land.fill('evenodd');
  }
  const landPixels = land.getImageData(0, 0, WIDTH, HEIGHT).data;

  const shelf = makeCanvasContext(WIDTH, HEIGHT, true);
  shelf.filter = 'blur(10px)';
  // Wrap the mask so the continental shelf is continuous across the antimeridian.
  for (const offset of [-WIDTH, 0, WIDTH]) shelf.drawImage(land.canvas, offset, 0);
  const shelfPixels = shelf.getImageData(0, 0, WIDTH, HEIGHT).data;

  const surface = makeCanvasContext();
  const night = makeCanvasContext();
  const bump = makeCanvasContext();
  const dayImage = surface.createImageData(WIDTH, HEIGHT);
  const nightImage = night.createImageData(WIDTH, HEIGHT);
  const bumpImage = bump.createImageData(WIDTH, HEIGHT);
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

      // Bump texture: R = land relief height, G/B = ocean mask for specular glint.
      const reliefHeight = landFraction * Math.min(1, 0.06 + elevation * 0.9 + ridge * 0.15);
      bumpImage.data[i] = Math.round(reliefHeight * 255);
      bumpImage.data[i + 1] = Math.round((1 - landFraction) * 255);
      bumpImage.data[i + 2] = bumpImage.data[i + 1];
      bumpImage.data[i + 3] = 255;

      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const settlement = (1 - polar) * (1 - elevation * 0.65) * (1 - dryness * 0.72);
      const clusters = THREE.MathUtils.smoothstep(broad + fine * 0.45, 0.08, 0.98);
      const lights = settlement * (shallowWater * 0.15 + clusters * 0.18);
      const spark = seed / 4294967296 < lights * 0.32 ? 0.48 + lights * 2 : 0;
      const intensity = Math.min(1, lights * 0.62 + spark);
      // Warm-gold city lights match the preprocessing used for public/textures/earth/night.webp.
      nightImage.data[i] = Math.round(255 * Math.min(1, intensity * (0.85 + 0.25 * intensity)));
      nightImage.data[i + 1] = Math.round(255 * Math.min(1, intensity * (0.5 + 0.28 * intensity)));
      nightImage.data[i + 2] = Math.round(255 * Math.min(1, intensity * (0.16 + 0.2 * intensity)));
      nightImage.data[i + 3] = 255;
    }
  }

  surface.putImageData(dayImage, 0, 0);
  night.putImageData(nightImage, 0, 0);
  bump.putImageData(bumpImage, 0, 0);
  const cloudCanvas = makeFallbackClouds();

  const dayTexture = new THREE.CanvasTexture(surface.canvas);
  const nightTexture = new THREE.CanvasTexture(night.canvas);
  const bumpTexture = new THREE.CanvasTexture(bump.canvas);
  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  dayTexture.colorSpace = THREE.SRGBColorSpace;
  nightTexture.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [dayTexture, nightTexture, bumpTexture, cloudTexture]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  return { dayTexture, nightTexture, bumpTexture, cloudTexture };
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

export function makeEarthMaterial(
  dayTexture: THREE.Texture,
  nightTexture: THREE.Texture,
  bumpTexture: THREE.Texture,
  sunDirection: THREE.Vector3,
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      dayMap: { value: dayTexture },
      nightMap: { value: nightTexture },
      bumpMap: { value: bumpTexture },
      sunDirection: { value: sunDirection },
      bumpScale: { value: 2.6 },
    },
    vertexShader: globeVertexShader,
    fragmentShader: /* glsl */`
      uniform sampler2D dayMap;
      uniform sampler2D nightMap;
      uniform sampler2D bumpMap;
      uniform vec3 sunDirection;
      uniform float bumpScale;
      varying vec3 worldPosition;
      varying vec3 worldNormal;
      varying vec2 surfaceUv;

      vec3 perturbNormal(vec3 surfPos, vec3 surfNorm, vec2 dHdxy) {
        vec3 vSigmaX = dFdx(surfPos);
        vec3 vSigmaY = dFdy(surfPos);
        vec3 R1 = cross(vSigmaY, surfNorm);
        vec3 R2 = cross(surfNorm, vSigmaX);
        float fDet = dot(vSigmaX, R1);
        vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
        return normalize(abs(fDet) * surfNorm - vGrad * bumpScale);
      }

      void main() {
        vec3 geoNormal = normalize(worldNormal);
        vec3 viewDir = normalize(cameraPosition - worldPosition);
        vec3 bumpSample = texture2D(bumpMap, surfaceUv).rgb;
        float height = bumpSample.r;
        float ocean = clamp(bumpSample.g, 0.0, 1.0);
        vec2 dHdxy = vec2(dFdx(height), dFdy(height));
        vec3 normal = perturbNormal(worldPosition, geoNormal, dHdxy);
        // Keep the ocean surface much smoother than continental relief.
        vec3 oceanNormal = normalize(mix(normal, geoNormal, ocean * 0.72));

        float sunAngle = dot(geoNormal, sunDirection);
        float sunAngleBumped = dot(normal, sunDirection);
        float daylight = smoothstep(-0.12, 0.12, sunAngle);
        float lambert = max(0.0, sunAngleBumped);
        float twilight = smoothstep(-0.2, -0.02, sunAngle) * (1.0 - smoothstep(0.02, 0.22, sunAngle));
        float terminator = exp(-pow((sunAngle + 0.015) / 0.1, 2.0));

        vec3 albedo = texture2D(dayMap, surfaceUv).rgb;
        vec3 cityLights = texture2D(nightMap, surfaceUv).rgb;

        // Deep night side with crisp warm-gold city lights.
        vec3 dark = albedo * vec3(0.022, 0.038, 0.075) + vec3(0.0015, 0.003, 0.008);
        float lightCore = dot(cityLights, vec3(0.34, 0.5, 0.16));
        dark += cityLights * (0.8 + 0.7 * lightCore) * 1.45;

        // Sunlit side: bump-mapped diffuse relief with warm terminator tint.
        vec3 lit = albedo * (0.34 + 0.92 * lambert);
        lit = mix(lit, lit * vec3(1.18, 0.86, 0.66), terminator * 0.45);

        // Ocean specular glint and Fresnel sky reflection.
        vec3 halfVector = normalize(sunDirection + viewDir);
        float sunlit = smoothstep(-0.04, 0.2, sunAngle);
        float sharpSpec = pow(max(dot(oceanNormal, halfVector), 0.0), 320.0);
        float broadSpec = pow(max(dot(oceanNormal, halfVector), 0.0), 64.0);
        vec3 specular = (vec3(1.0, 0.93, 0.78) * sharpSpec * 0.8
          + vec3(0.5, 0.68, 0.9) * broadSpec * 0.06) * ocean * sunlit;
        float fresnel = pow(1.0 - max(dot(geoNormal, viewDir), 0.0), 4.0);
        vec3 skyReflect = vec3(0.18, 0.42, 0.82) * fresnel * ocean * (0.22 + 0.78 * daylight) * 0.55;

        vec3 color = mix(dark, lit, daylight);
        color += specular * (0.35 + 0.65 * daylight) + skyReflect;

        // Warm amber scattering right along the day/night terminator.
        float scatter = twilight * 0.22 + terminator * 0.36;
        color += vec3(1.0, 0.47, 0.16) * scatter;
        // Cool Rayleigh haze on the sunlit limb.
        color += vec3(0.22, 0.46, 0.9) * fresnel * daylight * 0.24;

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function makeCloudMaterial(cloudTexture: THREE.Texture, sunDirection: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: {
      cloudMap: { value: cloudTexture },
      sunDirection: { value: sunDirection },
      cloudOpacity: { value: 0.86 },
    },
    vertexShader: globeVertexShader,
    transparent: true,
    depthWrite: false,
    fragmentShader: /* glsl */`
      uniform sampler2D cloudMap;
      uniform vec3 sunDirection;
      uniform float cloudOpacity;
      varying vec3 worldPosition;
      varying vec3 worldNormal;
      varying vec2 surfaceUv;

      void main() {
        vec4 cloudSample = texture2D(cloudMap, surfaceUv);
        float coverage = cloudSample.r;
        if (coverage < 0.015) discard;
        vec3 n = normalize(worldNormal);
        vec3 viewDir = normalize(cameraPosition - worldPosition);
        float sunAngle = dot(n, sunDirection);
        float daylight = smoothstep(-0.16, 0.22, sunAngle);
        float lambert = max(0.0, sunAngle);
        float twilight = smoothstep(-0.24, -0.02, sunAngle) * (1.0 - smoothstep(0.01, 0.2, sunAngle));
        float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);

        vec3 tint = mix(vec3(0.12, 0.18, 0.3), vec3(1.0, 0.985, 0.96), daylight);
        tint = mix(tint, vec3(1.0, 0.62, 0.38), twilight * 0.45);
        float light = 0.24 + 0.82 * lambert + 0.22 * daylight;
        float alpha = coverage * cloudOpacity * (0.08 + 0.92 * daylight + twilight * 0.25);
        alpha *= 0.68 + 0.32 * (1.0 - rim);

        gl_FragColor = vec4(tint * light, clamp(alpha, 0.0, 1.0));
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
        float sunSide = dot(n, sunDirection);
        float rayleighPhase = 0.75 * (1.0 + sunCos * sunCos);
        // Approximate optical path length through a thin spherical atmosphere.
        float limb = smoothstep(0.0, 0.2, viewCos) * (1.0 - smoothstep(0.22, 0.54, viewCos));
        float fresnel = pow(1.0 - clamp(viewCos, 0.0, 1.0), 2.2);
        float litAir = smoothstep(-0.3, 0.32, sunSide);
        float sunset = smoothstep(-0.38, -0.03, sunSide) * (1.0 - smoothstep(0.0, 0.32, sunSide));

        vec3 rayleigh = vec3(0.08, 0.32, 0.95);
        vec3 amber = vec3(1.0, 0.46, 0.16);
        vec3 color = rayleigh * (limb * rayleighPhase * (0.14 + 0.75 * litAir)
          + fresnel * 0.24 * (0.2 + 0.8 * litAir));
        color += amber * limb * sunset * 0.82;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
