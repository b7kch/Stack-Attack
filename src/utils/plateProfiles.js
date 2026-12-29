import * as THREE from 'three';

export const TRIVET_TOP_Y = 0.032;

/**
 * 5 distinct plate/bowl profiles with exact parametric topY(r) & bottomY(r)
 * functions (foot ring resting cleanly at local y = 0).
 */
export const PLATE_TYPES = {
  dinner: {
    id: 'dinner',
    label: 'Dinner Plate',
    radius: 1.05,
    footRadius: 0.56,
    height: 0.13,
    bottomY(r) {
      const t = Math.min(Math.max(r / this.radius, 0), 1);
      if (r <= this.footRadius) return 0;
      const u = (r - this.footRadius) / (this.radius - this.footRadius);
      return 0.015 + Math.pow(u, 1.55) * (this.height - 0.03);
    },
    topY(r) {
      const t = Math.min(Math.max(r / this.radius, 0), 1);
      if (r <= this.footRadius * 0.92) return 0.042;
      const u = (r - this.footRadius * 0.92) / (this.radius - this.footRadius * 0.92);
      return 0.042 + Math.pow(u, 1.6) * (this.height - 0.042);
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
      const u = (r - this.footRadius) / (this.radius - this.footRadius);
      return 0.02 + Math.pow(u, 1.45) * (this.height - 0.045);
    },
    topY(r) {
      if (r <= this.footRadius * 0.78) return 0.055;
      const u = (r - this.footRadius * 0.78) / (this.radius - this.footRadius * 0.78);
      return 0.055 + Math.pow(u, 1.5) * (this.height - 0.055);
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
      const u = (r - this.footRadius) / (this.radius - this.footRadius);
      return 0.01 + Math.pow(u, 1.5) * (this.height - 0.025);
    },
    topY(r) {
      if (r <= this.footRadius * 0.9) return 0.036;
      const u = (r - this.footRadius * 0.9) / (this.radius - this.footRadius * 0.9);
      return 0.036 + Math.pow(u, 1.5) * (this.height - 0.036);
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
      const u = (r - this.footRadius) / (this.radius - this.footRadius);
      return 0.015 + Math.pow(u, 1.45) * (this.height - 0.032);
    },
    topY(r) {
      if (r <= this.footRadius * 0.88) return 0.044;
      const u = (r - this.footRadius * 0.88) / (this.radius - this.footRadius * 0.88);
      return 0.044 + Math.pow(u, 1.55) * (this.height - 0.044);
    },
  },
  pasta: {
    id: 'pasta',
    label: 'Pasta Bowl',
    radius: 0.95,
    footRadius: 0.48,
    height: 0.25,
    bottomY(r) {
      if (r <= this.footRadius) return 0;
      const u = (r - this.footRadius) / (this.radius - this.footRadius);
      return 0.018 + Math.pow(u, 1.4) * (this.height - 0.04);
    },
    topY(r) {
      if (r <= this.footRadius * 0.84) return 0.048;
      const u = (r - this.footRadius * 0.84) / (this.radius - this.footRadius * 0.84);
      return 0.048 + Math.pow(u, 1.45) * (this.height - 0.048);
    },
  },
};

export const PLATE_TYPE_LIST = Object.values(PLATE_TYPES);

/**
 * Curated modern-country stoneware glaze palette.
 */
export const STONEWARE_PALETTE = [
  '#D9624B', // Terracotta
  '#EFECE6', // Warm Cream
  '#7D9A89', // Sage Green
  '#4A6073', // Slate Blue
  '#E0B05B', // Ochre Mustard
  '#B87A62', // Dusty Clay
  '#6E8898', // Coastal Blue
  '#8C996E', // Olive Moss
  '#C98B8B', // Muted Rose
  '#5A5450', // Warm Espresso
];

export function pickRandomGlaze(previousColor = null) {
  const candidates = STONEWARE_PALETTE.filter((c) => c !== previousColor);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Compute exact LatheGeometry matching the parametric bottomY(r) / topY(r) curves.
 */
const geometryCache = new Map();

export function getPlateGeometry(typeId) {
  if (geometryCache.has(typeId)) return geometryCache.get(typeId);
  const profile = PLATE_TYPES[typeId] || PLATE_TYPES.dinner;
  const pts = [];
  const steps = 18;

  // Outer bottom surface (center -> rim)
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * profile.radius;
    pts.push(new THREE.Vector2(r, profile.bottomY(r)));
  }

  // Rounded rim lip
  const rimR = profile.radius;
  const rimBottom = profile.bottomY(rimR);
  const rimTop = profile.topY(rimR);
  pts.push(new THREE.Vector2(rimR + 0.012, (rimBottom + rimTop) * 0.52));
  pts.push(new THREE.Vector2(rimR - 0.008, rimTop + 0.008));

  // Inner top surface (rim -> center)
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * (profile.radius - 0.025);
    pts.push(new THREE.Vector2(r, profile.topY(r)));
  }

  const geo = new THREE.LatheGeometry(pts, 56);
  geo.computeVertexNormals();
  geometryCache.set(typeId, geo);
  return geo;
}

/**
 * Zero-overlap / zero-gap stacking computation using 24 radial samples.
 */
export function computeRestingY(plateA, plateB) {
  if (!plateA) return TRIVET_TOP_Y;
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

  return plateA.restingY + Math.max(0.018, maxDelta);
}

export function recomputeStackPositions(rawStack) {
  const result = [];
  for (let i = 0; i < rawStack.length; i++) {
    const plate = rawStack[i];
    const prev = i > 0 ? result[i - 1] : null;
    const restingY = computeRestingY(prev, plate);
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

  // Fine artisan stoneware speckles
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.5 + Math.random() * 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(42, 34, 28, 0.14)' : 'rgba(255, 250, 240, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle rim accent band (maps near lathe outer edge)
  ctx.fillStyle = 'rgba(72, 54, 40, 0.22)';
  ctx.fillRect(0, 118, 256, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(hexColor, tex);
  return tex;
}
