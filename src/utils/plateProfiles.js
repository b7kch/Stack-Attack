import * as THREE from 'three';

export const DEFAULT_TRIVET_HEIGHT = 0.032;

/**
 * 5 distinct plate/bowl profiles with exact parametric topY(r) & bottomY(r)
 * functions (foot ring resting cleanly at local y = 0).
 */
export const PLATE_TYPES = {
  dinner: {
    id: 'dinner',
    label: 'Dinner Plate',
    radius: 1.02,
    footRadius: 0.56,
    height: 0.13,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = Math.min(1, (r - this.footRadius) / (this.radius - this.footRadius));
      return 0.015 + Math.pow(u, 1.55) * (this.height - 0.032);
    },
    topY(r) {
      if (r <= this.footRadius * 0.92) return 0.044;
      const u = Math.min(1, (r - this.footRadius * 0.92) / (this.radius - this.footRadius * 0.92));
      return 0.044 + Math.pow(u, 1.55) * (this.height - 0.044);
    },
  },
  soup: {
    id: 'soup',
    label: 'Soup Bowl',
    radius: 0.72,
    footRadius: 0.34,
    height: 0.36,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = Math.min(1, (r - this.footRadius) / (this.radius - this.footRadius));
      return 0.02 + Math.pow(u, 1.45) * (this.height - 0.048);
    },
    topY(r) {
      if (r <= this.footRadius * 0.78) return 0.056;
      const u = Math.min(1, (r - this.footRadius * 0.78) / (this.radius - this.footRadius * 0.78));
      return 0.056 + Math.pow(u, 1.45) * (this.height - 0.056);
    },
  },
  dessert: {
    id: 'dessert',
    label: 'Dessert Dish',
    radius: 0.68,
    footRadius: 0.36,
    height: 0.09,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = Math.min(1, (r - this.footRadius) / (this.radius - this.footRadius));
      return 0.012 + Math.pow(u, 1.5) * (this.height - 0.026);
    },
    topY(r) {
      if (r <= this.footRadius * 0.9) return 0.038;
      const u = Math.min(1, (r - this.footRadius * 0.9) / (this.radius - this.footRadius * 0.9));
      return 0.038 + Math.pow(u, 1.5) * (this.height - 0.038);
    },
  },
  salad: {
    id: 'salad',
    label: 'Salad Plate',
    radius: 0.88,
    footRadius: 0.46,
    height: 0.14,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = Math.min(1, (r - this.footRadius) / (this.radius - this.footRadius));
      return 0.015 + Math.pow(u, 1.45) * (this.height - 0.032);
    },
    topY(r) {
      if (r <= this.footRadius * 0.88) return 0.046;
      const u = Math.min(1, (r - this.footRadius * 0.88) / (this.radius - this.footRadius * 0.88));
      return 0.046 + Math.pow(u, 1.5) * (this.height - 0.046);
    },
  },
  pasta: {
    id: 'pasta',
    label: 'Pasta Bowl',
    radius: 0.94,
    footRadius: 0.48,
    height: 0.25,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = Math.min(1, (r - this.footRadius) / (this.radius - this.footRadius));
      return 0.018 + Math.pow(u, 1.4) * (this.height - 0.04);
    },
    topY(r) {
      if (r <= this.footRadius * 0.84) return 0.05;
      const u = Math.min(1, (r - this.footRadius * 0.84) / (this.radius - this.footRadius * 0.84));
      return 0.05 + Math.pow(u, 1.45) * (this.height - 0.05);
    },
  },
};

export const PLATE_TYPE_LIST = Object.values(PLATE_TYPES);

/**
 * Rich modern-country ceramic glaze palette (never repeats plate directly below).
 */
export const STONEWARE_PALETTE = [
  '#D95B43', // Terracotta
  '#D8A23A', // Mustard
  '#76937E', // Sage
  '#5A829D', // Dusty Blue
  '#EFE8DA', // Cream
  '#8E5A68', // Plum-Clay
  '#7B8550', // Olive
  '#4D5E70', // Slate
  '#D99B8C', // Blush
];

export function pickRandomGlaze(previousColor = null) {
  const candidates = STONEWARE_PALETTE.filter((c) => c !== previousColor);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Exact LatheGeometry matching parametric bottomY(r) / topY(r) curves.
 * Avoids r=0 degenerate pole vertices so outward normals compute cleanly with no cutout artifact.
 */
const geometryCache = new Map();

export function getPlateGeometry(typeId) {
  if (geometryCache.has(typeId)) return geometryCache.get(typeId);
  const profile = PLATE_TYPES[typeId] || PLATE_TYPES.dinner;
  const pts = [];
  const steps = 28;

  // Outer bottom surface (near center -> outer rim)
  for (let i = 0; i <= steps; i++) {
    const r = Math.max(0.004, (i / steps) * profile.radius);
    pts.push(new THREE.Vector2(r, profile.bottomY(r)));
  }

  // Smooth rounded semicircular ceramic rim lip (7 interpolated arc points)
  const rimR = profile.radius;
  const rimBottom = profile.bottomY(rimR);
  const rimTop = profile.topY(rimR);
  const lipRadius = Math.max(0.016, (rimTop - rimBottom) * 0.55);
  const lipCenterY = (rimBottom + rimTop) * 0.5;
  const lipArcSteps = 8;
  for (let a = 1; a < lipArcSteps; a++) {
    const theta = -Math.PI / 2 + (a / lipArcSteps) * Math.PI;
    const x = rimR + Math.cos(theta) * lipRadius * 0.9;
    const y = lipCenterY + Math.sin(theta) * lipRadius;
    pts.push(new THREE.Vector2(x, y));
  }

  // Inner top surface (outer rim -> near center)
  for (let i = steps; i >= 0; i--) {
    const r = Math.max(0.004, (i / steps) * (profile.radius - 0.02));
    pts.push(new THREE.Vector2(r, profile.topY(r)));
  }

  const geo = new THREE.LatheGeometry(pts, 96);
  geo.computeVertexNormals();
  geometryCache.set(typeId, geo);
  return geo;
}

/**
 * Zero-overlap / zero-gap stacking computation using 24 radial samples.
 */
export function computeRestingY(plateA, plateB, baseTopY = DEFAULT_TRIVET_HEIGHT) {
  if (!plateA) return baseTopY;
  const profA = PLATE_TYPES[plateA.typeId] || PLATE_TYPES.dinner;
  const profB = PLATE_TYPES[plateB.typeId] || PLATE_TYPES.dinner;

  const maxR = Math.min(profA.radius, profB.radius);
  const samples = 24;
  let maxDelta = 0;

  for (let i = 0; i <= samples; i++) {
    const r = (i / samples) * maxR;
    const delta = profA.topY(r) - profB.bottomY(r);
    if (delta > maxDelta) maxDelta = delta;
  }

  return plateA.restingY + Math.max(0.022, maxDelta);
}

export function recomputeStackPositions(rawStack, baseTopY = DEFAULT_TRIVET_HEIGHT) {
  const result = [];
  for (let i = 0; i < rawStack.length; i++) {
    const plate = rawStack[i];
    const prev = i > 0 ? result[i - 1] : null;
    const restingY = computeRestingY(prev, plate, baseTopY);
    result.push({ ...plate, restingY });
  }
  return result;
}

/**
 * Procedural fine ceramic speckle + subtle rim accent texture.
 */
const textureCache = new Map();

export function getStonewareTexture(hexColor) {
  if (textureCache.has(hexColor)) return textureCache.get(hexColor);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.5 + Math.random() * 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(42, 34, 28, 0.14)' : 'rgba(255, 250, 240, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(hexColor, tex);
  return tex;
}
