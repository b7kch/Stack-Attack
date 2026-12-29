import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  PLATE_TYPES,
  getPlateGeometry,
  getStonewareTexture,
} from '../utils/plateProfiles';

export function StackPlate({
  plate,
  index,
  stackLength,
  isTop,
  isHighlighted,
  isPeeking,
  impactSignal,
}) {
  const groupRef = useRef();
  const targetY = plate.restingY;
  const startY = targetY + 3.0;

  const yRef = useRef(startY);
  const velRef = useRef(0);
  const tiltRef = useRef(0.14);
  const scaleInRef = useRef(0.75);
  const settledRef = useRef(false);
  const rippleRef = useRef(0);

  const profile = PLATE_TYPES[plate.typeId] || PLATE_TYPES.dinner;
  const plateGeo = useMemo(() => getPlateGeometry(plate.typeId), [plate.typeId]);
  const mapTex = useMemo(() => getStonewareTexture(plate.color), [plate.color]);

  // Micro damped weight-ripple on top 2-3 plates beneath a newly pushed plate
  useEffect(() => {
    if (!impactSignal) return;
    const depth = stackLength - 1 - index;
    if (depth >= 1 && depth <= 3) {
      rippleRef.current = 1.0 / depth;
    }
  }, [impactSignal, index, stackLength]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);

    const desiredY = isPeeking ? targetY + 0.3 : targetY;

    if (!settledRef.current) {
      // Quick scale-in (~100ms)
      scaleInRef.current += (1.0 - scaleInRef.current) * Math.min(1, dt * 18);

      // Spring drop clamped strictly so it never sinks below restingY
      const stiffness = 280;
      const damping = 18;
      const force = (desiredY - yRef.current) * stiffness;
      velRef.current = (velRef.current + force * dt) * Math.exp(-damping * dt);
      yRef.current += velRef.current * dt;

      // Level out tilt naturally during fall
      tiltRef.current *= Math.exp(-10 * dt);

      if (yRef.current < desiredY) {
        yRef.current = desiredY;
        velRef.current = Math.abs(velRef.current) * 0.18;
      }

      if (Math.abs(desiredY - yRef.current) < 0.002 && Math.abs(velRef.current) < 0.015) {
        yRef.current = desiredY;
        tiltRef.current = 0;
        scaleInRef.current = 1;
        settledRef.current = true;
      }
    } else {
      yRef.current += (desiredY - yRef.current) * Math.min(1, dt * 14);
      tiltRef.current = 0;
      scaleInRef.current = 1;
    }

    // Apply micro damped weight-ripple
    if (rippleRef.current > 0.005) {
      const r = rippleRef.current;
      const t = state.clock.elapsedTime;
      groupRef.current.scale.set(scaleInRef.current, scaleInRef.current * (1 - r * 0.035), scaleInRef.current);
      groupRef.current.rotation.z = tiltRef.current + Math.sin(t * 28) * r * 0.018;
      rippleRef.current *= Math.exp(-11 * dt);
    } else {
      groupRef.current.scale.set(scaleInRef.current, scaleInRef.current, scaleInRef.current);
      groupRef.current.rotation.z = tiltRef.current;
    }

    groupRef.current.position.y = yRef.current;
  });

  return (
    <group ref={groupRef} position={[0, startY, 0]}>
      {/* Ambient-occlusion contact ring under foot ring */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[profile.footRadius * 0.68, profile.footRadius * 1.18, 40]} />
        <meshBasicMaterial color="#1C1917" transparent opacity={0.2} depthWrite={false} />
      </mesh>

      {/* Main Ceramic Plate/Bowl (clean outward normals, DoubleSide fallback prevents cutouts) */}
      <mesh geometry={plateGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={mapTex}
          color={plate.color}
          side={THREE.DoubleSide}
          roughness={0.16}
          metalness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.06}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Subtle highlight ring when selected from Mini Stack Ladder */}
      {isHighlighted && (
        <mesh position={[0, profile.height + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[profile.radius + 0.03, profile.radius + 0.08, 48]} />
          <meshBasicMaterial color="#E05A47" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Viewport-safe compact TOP callout with pointer dot and short leader line */}
      {isTop && (
        <Html
          position={[0, profile.height + 0.16, 0]}
          center
          distanceFactor={7.4}
          zIndexRange={[10, 0]}
        >
          <div className="pointer-events-none select-none flex flex-col items-center">
            <div className="whitespace-nowrap rounded-full bg-[#1C1917]/88 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-md backdrop-blur-md border border-white/20">
              TOP: {plate.label}
            </div>
            <div className="w-[1.5px] h-2.5 bg-[#1C1917]/75" />
            <div className="w-2 h-2 rounded-full bg-[#E05A47] border border-white shadow-sm" />
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * 3-Phase Pure-Physics Popped Plate (no hand rig):
 * Phase 1 (0–100ms): Anticipation lift straight up (+0.42) with slight right tilt.
 * Phase 2 (100–350ms): Throw arc spinning forward-right (+X, +Z) onto open counter space.
 * Phase 3 (350–1050ms): Two-tone ceramic shards + porcelain crumbs bouncing strictly at counterTopY.
 */
export function PoppedPlate({ item, counterTopY = 0, onComplete, onShatter }) {
  const plateRef = useRef();
  const shardsGroupRef = useRef();
  const elapsedRef = useRef(0);
  const shatteredRef = useRef(false);
  const completedRef = useRef(false);

  const plateGeo = useMemo(() => getPlateGeometry(item.typeId), [item.typeId]);

  const shards = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => {
      const isCrumb = i >= 10;
      const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = isCrumb ? 0.9 + Math.random() * 1.4 : 1.5 + Math.random() * 2.0;
      return {
        pos: new THREE.Vector3(0, 0, 0),
        vel: new THREE.Vector3(
          Math.cos(angle) * speed + 0.7,
          (isCrumb ? 1.2 : 1.5) + Math.random() * 1.6,
          Math.sin(angle) * speed + 0.5
        ),
        rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        scale: isCrumb ? 0.045 + Math.random() * 0.03 : 0.13 + Math.random() * 0.09,
        isInnerClay: isCrumb || i % 2 === 1,
      };
    });
  }, []);

  const shardGeo = useMemo(() => new THREE.TetrahedronGeometry(1, 0), []);

  useFrame((_, delta) => {
    if (completedRef.current) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;

    const impactX = 1.65;
    const impactZ = 1.35;

    // Phase 1: Anticipation lift (0 - 0.10s)
    if (t < 0.1) {
      const p = t / 0.1;
      const ease = 1 - Math.pow(1 - p, 2);
      if (plateRef.current) {
        plateRef.current.position.set(0, item.startY + ease * 0.42, 0);
        plateRef.current.rotation.set(0, 0, -ease * 0.22);
      }
      return;
    }

    // Phase 2: Throw arc forward-right (0.10 - 0.35s)
    if (t < 0.35) {
      const p = (t - 0.1) / 0.25;
      if (plateRef.current) {
        plateRef.current.position.set(
          p * impactX,
          item.startY + 0.42 + Math.sin(p * Math.PI) * 0.95 - p * (item.startY - counterTopY + 0.38),
          p * impactZ
        );
        plateRef.current.rotation.set(p * 2.1, p * 4.2, -0.22 - p * 1.5);
      }
      return;
    }

    // Trigger shatter once at exact impact frame
    if (!shatteredRef.current) {
      shatteredRef.current = true;
      if (plateRef.current) plateRef.current.visible = false;
      if (shardsGroupRef.current) {
        shardsGroupRef.current.visible = true;
        shardsGroupRef.current.position.set(impactX, counterTopY + 0.08, impactZ);
      }
      onShatter?.();
    }

    // Phase 3: Shatter scatter & bounce strictly at counterTopY
    const shardT = t - 0.35;
    const duration = 0.7;
    const opacity = Math.max(0, 1 - Math.pow(shardT / duration, 1.6));

    if (shardsGroupRef.current) {
      const worldOffsetY = counterTopY + 0.08;
      shardsGroupRef.current.children.forEach((mesh, idx) => {
        const s = shards[idx];
        s.vel.y -= 9.8 * dt;
        s.pos.addScaledVector(s.vel, dt);

        const worldY = worldOffsetY + s.pos.y;
        const floorY = counterTopY + 0.02;
        if (worldY < floorY) {
          s.pos.y = floorY - worldOffsetY;
          s.vel.y = Math.abs(s.vel.y) * 0.38;
          s.vel.x *= 0.72;
          s.vel.z *= 0.72;
        }

        mesh.position.copy(s.pos);
        mesh.rotation.x += s.rotVel.x * dt;
        mesh.rotation.y += s.rotVel.y * dt;
        mesh.rotation.z += s.rotVel.z * dt;
        if (mesh.material) mesh.material.opacity = opacity;
      });
    }

    if (t >= 1.05) {
      completedRef.current = true;
      onComplete?.(item.popId);
    }
  });

  return (
    <group>
      <mesh ref={plateRef} geometry={plateGeo} position={[0, item.startY, 0]} castShadow>
        <meshPhysicalMaterial
          color={item.color}
          side={THREE.DoubleSide}
          roughness={0.16}
          metalness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.06}
        />
      </mesh>

      <group ref={shardsGroupRef} visible={false}>
        {shards.map((s, idx) => (
          <mesh
            key={idx}
            geometry={shardGeo}
            scale={[s.scale, s.scale * 0.45, s.scale]}
            rotation={s.rot}
            castShadow
          >
            <meshPhysicalMaterial
              color={s.isInnerClay ? '#EFE8DA' : item.color}
              roughness={s.isInnerClay ? 0.85 : 0.18}
              clearcoat={s.isInnerClay ? 0 : 0.95}
              transparent
              opacity={1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
