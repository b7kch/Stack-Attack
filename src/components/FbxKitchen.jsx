import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import {
  createMarbleTexture,
  createSubwayTileTextures,
  createLinenTowelTexture,
  createOakWoodTextures,
} from '../utils/textures';

const FBX_URL = encodeURI('/models/kitchenfbx.fbx');
const TARGET_WIDTH = 12.0;

/**
 * Classifies an FBX mesh by name + material name + normalized bounds/position
 * and returns a rich Modern Country Kitchen PBR material (never flat default grey).
 */
function createCountryMaterial(meshName, matName, worldBox, globalBox, sharedMaps) {
  const n = `${meshName} ${matName}`.toLowerCase();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  worldBox.getSize(size);
  worldBox.getCenter(center);

  const gSize = new THREE.Vector3();
  globalBox.getSize(gSize);
  const relY = (center.y - globalBox.min.y) / Math.max(gSize.y, 0.001);
  const relX = (center.x - globalBox.min.x) / Math.max(gSize.x, 0.001);

  // 1. Scale overlapping left trivet area (detected by name)
  if (/scale|balance/.test(n)) {
    return null; // signal to hide
  }

  // 2. Handles, pulls, knobs, brass accents
  if (/knob|handle|pull|brass|gold|hinge|faucet|tap/.test(n)) {
    return new THREE.MeshStandardMaterial({
      color: '#C9A255',
      metalness: 0.85,
      roughness: 0.28,
      envMapIntensity: 1.15,
    });
  }

  // 3. Stove burners / grates
  if (/burner|grate|stove|hob|ring|cooktop/.test(n) && !/knob|oven/.test(n)) {
    return new THREE.MeshStandardMaterial({
      color: '#282B30',
      metalness: 0.38,
      roughness: 0.8,
      envMapIntensity: 0.9,
    });
  }

  // 4. Oven glass
  if (/oven.*glass|glass.*oven|window/.test(n)) {
    return new THREE.MeshPhysicalMaterial({
      color: '#1B1F24',
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
      envMapIntensity: 1.25,
    });
  }

  // 5. Oven frame / steel / metallic trim / whisk / blade
  if (/oven|steel|chrome|metal|whisk|spoon|fork|knife.*blade|spout|lid.*metal/.test(n)) {
    return new THREE.MeshStandardMaterial({
      color: '#C4C7CC',
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: 1.1,
    });
  }

  // 6. Hanging dish towel / cloth
  if (/towel|cloth|napkin|rag|linen/.test(n)) {
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.linen,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.65,
    });
  }

  // 7. Kettle
  if (/kettle|teapot/.test(n)) {
    if (/wood|handle|knob/.test(n)) {
      return new THREE.MeshStandardMaterial({ color: '#5C3D2E', roughness: 0.65 });
    }
    return new THREE.MeshPhysicalMaterial({
      color: '#3C6E78',
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.2,
    });
  }

  // 8. Coffee carafe / pour-over glass
  if (/carafe|chemex|pour|coffee.*glass|glass/.test(n)) {
    return new THREE.MeshPhysicalMaterial({
      color: '#E8F0EE',
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
      envMapIntensity: 1.2,
    });
  }

  // 9. Oil / vinegar bottle
  if (/oil|bottle|vinegar/.test(n)) {
    return new THREE.MeshPhysicalMaterial({
      color: '#566A3E',
      roughness: 0.18,
      metalness: 0.0,
      transparent: true,
      opacity: 0.84,
      clearcoat: 0.9,
      envMapIntensity: 1.1,
    });
  }

  // 10. Cutting board / grinder / wood props
  if (/board|grinder|wood|walnut|oak|cork|rolling|tray/.test(n)) {
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.oak.map,
      color: '#B58356',
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.85,
    });
  }

  // 11. Teacup, saucer, canister, crock, mug, jar
  if (/cup|mug|saucer|canister|crock|jar|pot|ceramic|bowl|dish/.test(n)) {
    return new THREE.MeshPhysicalMaterial({
      color: '#EFEAE0',
      roughness: 0.26,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.0,
    });
  }

  // 12. Countertop slab
  if (/counter|top|table|slab|marble|worktop/.test(n)) {
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.marble,
      roughness: 0.34,
      metalness: 0.03,
      envMapIntensity: 0.95,
    });
  }

  // 13. Backsplash / wall
  if (/wall|backsplash|tile|back/.test(n)) {
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.tile.map,
      bumpMap: sharedMaps.tile.bumpMap,
      bumpScale: 0.012,
      roughnessMap: sharedMaps.tile.roughnessMap,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.75,
    });
  }

  // 14. Cabinets & drawers
  if (/cabinet|drawer|door|cupboard|base|body|panel|kitchen/.test(n)) {
    return new THREE.MeshStandardMaterial({
      color: '#6F8773',
      roughness: 0.52,
      metalness: 0.03,
      envMapIntensity: 0.85,
    });
  }

  // Smart positional heuristic fallback (never flat default grey!)
  const isFlatWide = size.y < Math.max(size.x, size.z) * 0.18 && size.x > gSize.x * 0.4;
  if (isFlatWide && relY > 0.32 && relY < 0.62) {
    // Likely countertop slab
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.marble,
      roughness: 0.34,
      metalness: 0.03,
      envMapIntensity: 0.95,
    });
  }
  if (relY < 0.42 && size.y > gSize.y * 0.12) {
    // Lower cabinet zone -> Sage green
    return new THREE.MeshStandardMaterial({
      color: '#6F8773',
      roughness: 0.52,
      metalness: 0.03,
      envMapIntensity: 0.85,
    });
  }
  if (relY > 0.42 && size.z < gSize.z * 0.25 && size.x > gSize.x * 0.5) {
    // Vertical back wall -> Subway tiles
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.tile.map,
      bumpMap: sharedMaps.tile.bumpMap,
      bumpScale: 0.012,
      roughnessMap: sharedMaps.tile.roughnessMap,
      roughness: 0.72,
      envMapIntensity: 0.75,
    });
  }
  // Small countertop decor/props -> warm country accents by X zone
  if (relX < 0.35) {
    return new THREE.MeshPhysicalMaterial({
      color: '#EFEAE0',
      roughness: 0.32,
      clearcoat: 0.6,
      envMapIntensity: 0.95,
    });
  }
  if (relX > 0.68) {
    return new THREE.MeshStandardMaterial({
      map: sharedMaps.oak.map,
      color: '#A37146',
      roughness: 0.62,
      envMapIntensity: 0.85,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: '#D9624B',
    roughness: 0.34,
    clearcoat: 0.65,
    envMapIntensity: 0.95,
  });
}

export default function FbxKitchen({
  visible = true,
  scaleMultiplier = 1.0,
  offset = [0, 0, 0],
  rotationYDeg = 0,
  showDebugHelpers = false,
  onStatusChange,
  onSurfaceDetected,
}) {
  const outerGroupRef = useRef();
  const [rawGroup, setRawGroup] = useState(null);
  const [normTransform, setNormTransform] = useState({ scale: 1, center: [0, 0, 0] });

  const sharedMaps = useMemo(
    () => ({
      marble: createMarbleTexture(),
      tile: createSubwayTileTextures(),
      linen: createLinenTowelTexture(),
      oak: createOakWoodTextures(),
    }),
    []
  );

  useEffect(() => {
    let active = true;
    onStatusChange?.({ state: 'loading', message: 'Loading FBX...' });

    async function loadModel() {
      try {
        const headRes = await fetch(FBX_URL, { method: 'HEAD' });
        const contentType = (headRes.headers.get('content-type') || '').toLowerCase();
        if (!headRes.ok) throw new Error(`HTTP ${headRes.status} loading ${FBX_URL}`);
        if (contentType.includes('text/html')) {
          throw new Error(`Server returned text/html for ${FBX_URL}. Restart Vite dev server.`);
        }

        const manager = new THREE.LoadingManager();
        manager.onError = (url) => {
          console.warn('[FbxKitchen] Missing/failed external texture (ignored):', url);
        };

        const loader = new FBXLoader(manager);
        loader.load(
          FBX_URL,
          (fbx) => {
            if (!active) return;

            const cloned = fbx.clone(true);
            cloned.updateMatrixWorld(true);
            const globalBox = new THREE.Box3().setFromObject(cloned);

            const disposables = [];
            const meshNames = [];
            const matNames = new Set();
            let meshCount = 0;

            cloned.traverse((obj) => {
              if (obj.isLight || obj.isCamera) {
                obj.visible = false;
                return;
              }
              if (!obj.isMesh) return;

              meshCount += 1;
              meshNames.push(obj.name || `(unnamed_${meshCount})`);
              const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
              origMats.forEach((m) => m?.name && matNames.add(m.name));

              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.geometry) disposables.push(obj.geometry);

              const worldBox = new THREE.Box3().setFromObject(obj);
              const firstMatName = origMats[0]?.name || '';
              const nextMat = createCountryMaterial(
                obj.name || '',
                firstMatName,
                worldBox,
                globalBox,
                sharedMaps
              );

              if (nextMat === null) {
                // Hide overlapping kitchen scale mesh
                obj.visible = false;
              } else {
                disposables.push(nextMat);
                obj.material = nextMat;
              }
            });

            if (meshCount === 0) {
              throw new Error('FBX parsed cleanly but contains 0 meshes.');
            }

            const rawSize = new THREE.Vector3();
            const rawCenter = new THREE.Vector3();
            globalBox.getSize(rawSize);
            globalBox.getCenter(rawCenter);

            const maxHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
            const baseScale = TARGET_WIDTH / maxHoriz;

            const tx = -rawCenter.x * baseScale;
            const ty = -globalBox.min.y * baseScale - 2.35;
            const tz = -rawCenter.z * baseScale - 0.6;

            console.info('[FbxKitchen] Mesh & Material Inventory:', {
              meshCount,
              uniqueMaterials: Array.from(matNames),
              sampleMeshes: meshNames.slice(0, 60),
              rawSize: rawSize.toArray().map((n) => Number(n.toFixed(2))),
              baseScale: Number(baseScale.toFixed(5)),
            });

            setNormTransform({ scale: baseScale, center: [tx, ty, tz] });
            setRawGroup({ object: cloned, disposables, meshCount, rawSize });
            onStatusChange?.({
              state: 'loaded',
              meshCount,
              message: `FBX: ${meshCount} meshes colored`,
            });
          },
          (progress) => {
            if (!active || !progress.total) return;
            const pct = Math.round((progress.loaded / progress.total) * 100);
            onStatusChange?.({ state: 'loading', message: `Loading FBX... ${pct}%` });
          },
          (err) => {
            if (!active) return;
            console.error('[FbxKitchen] FBXLoader failed:', err);
            onStatusChange?.({ state: 'error', message: `FBX Error: ${err?.message || err}` });
          }
        );
      } catch (err) {
        if (!active) return;
        console.error('[FbxKitchen] Pre-flight/load failed:', err);
        onStatusChange?.({ state: 'error', message: `FBX Error: ${err?.message || err}` });
      }
    }

    loadModel();
    return () => {
      active = false;
    };
  }, [onStatusChange, sharedMaps]);

  // Raycast downward at left countertop spot to get exact counterTopY whenever transform updates
  useEffect(() => {
    if (!rawGroup || !outerGroupRef.current) return;
    outerGroupRef.current.updateMatrixWorld(true);

    const anchorX = -4.65;
    const anchorZ = 0.35;
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(anchorX, 6.0, anchorZ),
      new THREE.Vector3(0, -1, 0)
    );
    const hits = raycaster.intersectObject(outerGroupRef.current, true);
    // Filter for horizontal-ish countertop hits near plausible height (-1.5 .. 1.8)
    const counterHit = hits.find((h) => {
      const y = h.point.y;
      return y > -1.5 && y < 1.8 && (!h.face || Math.abs(h.face.normal.y) > 0.35);
    });

    if (counterHit) {
      onSurfaceDetected?.({
        x: anchorX,
        y: counterHit.point.y,
        z: anchorZ,
      });
    } else {
      onSurfaceDetected?.({ x: anchorX, y: 0, z: anchorZ });
    }
  }, [rawGroup, scaleMultiplier, offset, rotationYDeg, onSurfaceDetected]);

  // Dispose cloned resources on unmount
  useEffect(() => {
    return () => {
      if (rawGroup?.disposables) {
        rawGroup.disposables.forEach((item) => item?.dispose?.());
      }
    };
  }, [rawGroup]);

  const rotationRad = useMemo(() => (rotationYDeg * Math.PI) / 180, [rotationYDeg]);

  const boxHelper = useMemo(() => {
    if (!rawGroup?.object) return null;
    const box = new THREE.Box3().setFromObject(rawGroup.object);
    return new THREE.Box3Helper(box, 0xff00ff);
  }, [rawGroup]);

  if (!rawGroup) return null;

  const finalScale = normTransform.scale * scaleMultiplier;

  return (
    <group
      ref={outerGroupRef}
      visible={visible}
      position={[
        normTransform.center[0] + offset[0],
        normTransform.center[1] + offset[1],
        normTransform.center[2] + offset[2],
      ]}
      rotation={[0, rotationRad, 0]}
    >
      <primitive object={rawGroup.object} scale={[finalScale, finalScale, finalScale]} />
      {showDebugHelpers && (
        <group scale={[finalScale, finalScale, finalScale]}>
          {boxHelper && <primitive object={boxHelper} />}
          <axesHelper args={[Math.max(rawGroup.rawSize.x, rawGroup.rawSize.y) * 0.4]} />
        </group>
      )}
    </group>
  );
}
