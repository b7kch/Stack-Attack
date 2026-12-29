import React, { useEffect, useState, useMemo } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const FBX_URL = '/models/kitchenfbx.fbx';
const TARGET_WIDTH = 12.0;

/**
 * Loads /models/kitchenfbx.fbx via FBXLoader, strips lights/cameras,
 * normalizes scale & position via THREE.Box3, fixes PBR/Phong materials,
 * and disposes cloned resources on unmount.
 */
export default function FbxKitchen({
  visible = true,
  scaleMultiplier = 1.0,
  offset = [0, 0, 0],
  rotationYDeg = 0,
  onLoaded,
  onError,
}) {
  const [rawGroup, setRawGroup] = useState(null);
  const [normTransform, setNormTransform] = useState({ scale: 1, center: [0, 0, 0] });

  useEffect(() => {
    let active = true;
    const manager = new THREE.LoadingManager();
    manager.onError = (url) => {
      console.warn('[FbxKitchen] Missing or failed external texture:', url);
    };

    const loader = new FBXLoader(manager);
    loader.load(
      FBX_URL,
      (fbx) => {
        if (!active) return;

        const cloned = fbx.clone(true);
        const disposables = [];

        // Strip lights & cameras, clean up materials & shadows
        cloned.traverse((obj) => {
          if (obj.isLight || obj.isCamera) {
            obj.visible = false;
            return;
          }
          if (!obj.isMesh) return;

          obj.castShadow = true;
          obj.receiveShadow = true;

          if (obj.geometry) {
            disposables.push(obj.geometry);
          }

          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          const fixedMats = materials.map((origMat) => {
            if (!origMat) return origMat;
            const mat = origMat.clone();
            disposables.push(mat);

            if (mat.map) {
              mat.map.colorSpace = THREE.SRGBColorSpace;
              mat.map.needsUpdate = true;
            } else if (mat.color) {
              // Fallback to warm matte color if material renders pitch black with no map
              const lum = 0.2126 * mat.color.r + 0.7152 * mat.color.g + 0.0722 * mat.color.b;
              if (lum < 0.03) {
                mat.color.set('#E6DFD3');
              }
            }

            if (mat.isMeshPhongMaterial) {
              mat.shininess = Math.min(mat.shininess || 20, 42);
              if (mat.specular) {
                mat.specular.multiplyScalar(0.35);
              }
            }

            if ('envMapIntensity' in mat) {
              mat.envMapIntensity = 0.95;
            }

            mat.needsUpdate = true;
            return mat;
          });

          obj.material = Array.isArray(obj.material) ? fixedMats : fixedMats[0];
        });

        // Auto-normalize scale & placement via Box3
        cloned.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(cloned);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxHoriz = Math.max(size.x, size.z, 0.001);
        const baseScale = TARGET_WIDTH / maxHoriz;

        // Place bottom near y = -1.5, centered on X, tucked behind trivet along -Z
        const tx = -center.x * baseScale;
        const ty = -box.min.y * baseScale - 1.5;
        const tz = -center.z * baseScale - 2.2;

        setNormTransform({ scale: baseScale, center: [tx, ty, tz] });
        setRawGroup({ object: cloned, disposables });
        onLoaded?.();
      },
      undefined,
      (err) => {
        if (!active) return;
        console.error('[FbxKitchen] Failed to load FBX kitchen:', err);
        onError?.(err);
      }
    );

    return () => {
      active = false;
    };
  }, [onLoaded, onError]);

  // Dispose cloned geometries/materials on unmount
  useEffect(() => {
    return () => {
      if (rawGroup?.disposables) {
        rawGroup.disposables.forEach((item) => {
          if (item && typeof item.dispose === 'function') {
            item.dispose();
          }
        });
      }
    };
  }, [rawGroup]);

  const rotationRad = useMemo(() => (rotationYDeg * Math.PI) / 180, [rotationYDeg]);

  if (!rawGroup) return null;

  const finalScale = normTransform.scale * scaleMultiplier;

  return (
    <group
      visible={visible}
      position={[
        normTransform.center[0] + offset[0],
        normTransform.center[1] + offset[1],
        normTransform.center[2] + offset[2],
      ]}
      rotation={[0, rotationRad, 0]}
    >
      <primitive object={rawGroup.object} scale={[finalScale, finalScale, finalScale]} />
    </group>
  );
}
