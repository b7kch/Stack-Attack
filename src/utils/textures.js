import * as THREE from 'three';

/**
 * Paired procedural PBR maps for warm honey-oak butcher-block counter:
 * 1. map (diffuse planks + grain)
 * 2. bumpMap (plank seams + wood pore height)
 * 3. roughnessMap (varied satin sheen per plank)
 */
export function createOakWoodTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  ctx.fillStyle = '#C49A6C';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const plankH = size / plankCount;
  const plankTones = ['#C99F71', '#BE9263', '#CFA578', '#B88C5D'];
  const plankRoughs = ['#8C8C8C', '#A6A6A6', '#949494', '#ADADAD'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = plankTones[p % plankTones.length];
    ctx.fillRect(0, y0, size, plankH);

    rCtx.fillStyle = plankRoughs[p % plankRoughs.length];
    rCtx.fillRect(0, y0, size, plankH);

    // Subtle butt-joint vertical seam inside each plank
    const jointX = ((p * 173 + 90) % (size - 80)) + 40;
    ctx.fillStyle = 'rgba(82, 48, 22, 0.2)';
    ctx.fillRect(jointX, y0, 1.5, plankH);
    bCtx.fillStyle = '#484848';
    bCtx.fillRect(jointX, y0, 2, plankH);

    // Organic horizontal wood grain & pores
    for (let g = 0; g < 26; g++) {
      const gy = y0 + Math.random() * plankH;
      const dark = g % 2 === 0;
      ctx.strokeStyle = dark ? 'rgba(98, 60, 26, 0.11)' : 'rgba(255, 234, 205, 0.1)';
      ctx.lineWidth = 0.8 + Math.random() * 1.5;

      bCtx.strokeStyle = dark ? '#646464' : '#969696';
      bCtx.lineWidth = 1;

      rCtx.strokeStyle = dark ? '#B8B8B8' : '#7A7A7A';
      rCtx.lineWidth = 1;

      const c1 = gy + (Math.random() - 0.5) * 4;
      const c2 = gy + (Math.random() - 0.5) * 4;

      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, c1, 340, c2, size, gy);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(170, c1, 340, c2, size, gy);
      bCtx.stroke();

      rCtx.beginPath();
      rCtx.moveTo(0, gy);
      rCtx.bezierCurveTo(170, c1, 340, c2, size, gy);
      rCtx.stroke();
    }

    // Horizontal plank seam
    ctx.fillStyle = 'rgba(82, 48, 22, 0.28)';
    ctx.fillRect(0, y0, size, 1.5);
    bCtx.fillStyle = '#323232';
    bCtx.fillRect(0, y0, size, 2.5);
    rCtx.fillStyle = '#E0E0E0';
    rCtx.fillRect(0, y0, size, 2.5);
  }

  const configure = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    bumpMap: configure(bumpCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
}

/**
 * Paired procedural PBR maps for glossy cream subway-tile backsplash (#F5F2EB):
 * - map (tiles + clean slate grout)
 * - bumpMap (crisp tile bevel)
 * - roughnessMap (glossy tile face ~0.25 vs matte grout ~0.92)
 */
export function createSubwayTileTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Grout base
  ctx.fillStyle = '#CBD1D4';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EAEAEA'; // matte grout
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const tileW = size / cols;
  const tileH = size / rows;
  const gap = 3;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? tileW / 2 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset + gap / 2;
      const y = r * tileH + gap / 2;
      const w = tileW - gap;
      const h = tileH - gap;

      const delta = Math.floor(Math.random() * 5) - 2;
      ctx.fillStyle = `rgb(${245 + delta}, ${242 + delta}, ${235 + delta})`;
      ctx.fillRect(x, y, w, h);

      // Raised bevel tile height
      bCtx.fillStyle = '#B8B8B8';
      bCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = '#EAEAEA';
      bCtx.fillRect(x + 3, y + 3, w - 6, h - 6);

      // Smooth satin-gloss tile face (avoid harsh hotspot)
      rCtx.fillStyle = '#585858';
      rCtx.fillRect(x, y, w, h);
    }
  }

  const configure = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4.5, 2.0);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    bumpMap: configure(bumpCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
}

/**
 * Paired procedural cork trivet grain maps (map + bumpMap).
 */
export function createCorkTrivetTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#B8956A';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() * 1.9;
    const dark = i % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(92, 62, 32, 0.26)' : 'rgba(235, 210, 175, 0.26)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = dark ? '#454545' : '#AEAEAE';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { map, bumpMap };
}

/**
 * Bright creamy veined marble/quartz texture (#F1ECE2) for FBX countertop slab.
 */
export function createMarbleTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F1ECE2';
  ctx.fillRect(0, 0, size, size);

  for (let v = 0; v < 22; v++) {
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(138, 130, 120, 0.16)' : 'rgba(175, 168, 155, 0.11)';
    ctx.lineWidth = 0.8 + Math.random() * 2.4;
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.3) * 110;
      y += (Math.random() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm terracotta/flax striped linen texture for oven hanging dish towel.
 */
export function createLinenTowelTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#E5DDD0';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#C86450';
  for (let y = 24; y < size; y += 48) {
    ctx.fillRect(0, y, size, 12);
    ctx.fillRect(0, y + 18, size, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
