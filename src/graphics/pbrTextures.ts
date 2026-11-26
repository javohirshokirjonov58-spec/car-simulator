import * as THREE from 'three';

export interface PbrMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function wrapTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Generates procedural PBR maps (Albedo, Normal, Roughness, AO) without requiring external binary image downloads.
 */
export function generatePbrSet(
  kind: 'asphalt' | 'soil' | 'grass' | 'sand' | 'snow' | 'metal',
  repeatX = 1,
  repeatY = 1
): PbrMaterialMaps {
  const size = 256;
  const [albedoC, albedoCtx] = makeCanvas(size);
  const [normalC, normalCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);
  const [aoC, aoCtx] = makeCanvas(size);

  const palettes: Record<typeof kind, { base: [number, number, number]; var: number; rough: number }> = {
    asphalt: { base: [44, 48, 54], var: 18, rough: 195 },
    soil: { base: [92, 62, 38], var: 26, rough: 230 },
    grass: { base: [64, 108, 48], var: 28, rough: 215 },
    sand: { base: [198, 172, 122], var: 22, rough: 225 },
    snow: { base: [228, 236, 245], var: 14, rough: 185 },
    metal: { base: [155, 165, 178], var: 12, rough: 90 },
  };
  const cfg = palettes[kind];

  const albedoData = albedoCtx.createImageData(size, size);
  const normalData = normalCtx.createImageData(size, size);
  const roughData = roughCtx.createImageData(size, size);
  const aoData = aoCtx.createImageData(size, size);

  let seed = kind.charCodeAt(0) * 997;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = rand() - 0.5;
      const streak = kind === 'soil' ? Math.sin(x * 0.25) * 10 : kind === 'metal' ? Math.sin(y * 0.6) * 4 : 0;

      albedoData.data[idx] = Math.max(0, Math.min(255, cfg.base[0] + n * cfg.var + streak));
      albedoData.data[idx + 1] = Math.max(0, Math.min(255, cfg.base[1] + n * cfg.var + streak));
      albedoData.data[idx + 2] = Math.max(0, Math.min(255, cfg.base[2] + n * cfg.var + streak));
      albedoData.data[idx + 3] = 255;

      // Tangent-space normal perturbation
      normalData.data[idx] = Math.max(0, Math.min(255, 128 + n * 42));
      normalData.data[idx + 1] = Math.max(0, Math.min(255, 128 + (rand() - 0.5) * 42));
      normalData.data[idx + 2] = 245;
      normalData.data[idx + 3] = 255;

      const rVal = Math.max(25, Math.min(255, cfg.rough + n * 35));
      roughData.data[idx] = rVal;
      roughData.data[idx + 1] = rVal;
      roughData.data[idx + 2] = rVal;
      roughData.data[idx + 3] = 255;

      const aoVal = Math.max(150, Math.min(255, 225 + n * 45));
      aoData.data[idx] = aoVal;
      aoData.data[idx + 1] = aoVal;
      aoData.data[idx + 2] = aoVal;
      aoData.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  normalCtx.putImageData(normalData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  aoCtx.putImageData(aoData, 0, 0);

  // Add subtle dashed road markings for asphalt
  if (kind === 'asphalt') {
    albedoCtx.fillStyle = 'rgba(235, 225, 195, 0.22)';
    albedoCtx.fillRect(0, 0, 4, size);
    albedoCtx.fillRect(size - 4, 0, 4, size);
  }

  return {
    map: wrapTexture(albedoC, repeatX, repeatY, true),
    normalMap: wrapTexture(normalC, repeatX, repeatY, false),
    roughnessMap: wrapTexture(roughC, repeatX, repeatY, false),
    aoMap: wrapTexture(aoC, repeatX, repeatY, false),
  };
}
