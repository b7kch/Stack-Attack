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
  const startY = targetY + 2.8;

  const yRef = useRef(startY);
  const velRef = useRef(0);
  const settledRef = useRef(false);
  const rippleRef = useRef(0);

  const profile = PLATE_TYPES[plate.typeId] || PLATE_TYPES.dinner;
  const plateGeo = useMemo(() => getPlateGeometry(plate.typeId), [plate.typeId]);
  const mapTex = useMemo(() => getStonewareTexture(plate.color), [plate.color]);

  // Trigger micro damped weight-ripple on top 2-3 plates beneath a newly pushed plate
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

    const desiredY = isPeeking ? targetY + 0.34 : targetY;

    if (!settledRef.current) {
      // Spring drop clamped strictly so it never sinks below restingY
      const stiffness = 260;
      const damping = 18;
      const force = (desiredY - yRef.current) * stiffness;
      velRef.current = (velRef.current + force * dt) * Math.exp(-damping * dt);
      yRef.current += velRef.current * dt;

      if (yRef.current < desiredY) {
        yRef.current = desiredY;
        velRef.current = Math.abs(velRef.current) * 0.2;
      }

      if (Math.abs(desiredY - yRef.current) < 0.002 && Math.abs(velRef.current) < 0.015) {
        yRef.current = desiredY;
        settledRef.current = true;
      }
    } else {
      yRef.current += (desiredY - yRef.current) * Math.min(1, dt * 14);
    }

    // Apply micro damped weight-ripple (slight vertical compression + tilt wobble)
    if (rippleRef.current > 0.005) {
      const r = rippleRef.current;
      const t = state.clock.elapsedTime;
      groupRef.current.scale.y = 1 - r * 0.035;
      groupRef.current.rotation.z = Math.sin(t * 28) * r * 0.018;
      rippleRef.current *= Math.exp(-11 * dt);
    } else {
      groupRef.current.scale.y = 1;
      groupRef.current.rotation.z = 0;
    }

    groupRef.current.position.y = yRef.current;
  });

  return (
    <group ref={groupRef} position={[0, startY, 0]}>
      {/* Ambient-occlusion contact ring under foot ring */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[profile.footRadius * 0.72, profile.footRadius * 1.15, 36]} />
        <meshBasicMaterial color="#1C1917" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* Main Ceramic Plate/Bowl with realistic clearcoat reflections */}
      <mesh geometry={plateGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={mapTex}
          color={plate.color}
          roughness={0.16}
          metalness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.06}
          envMapIntensity={1.25}
          emissive={isHighlighted || isPeeking ? '#E05A47' : '#000000'}
          emissiveIntensity={isHighlighted || isPeeking ? 0.22 : 0}
        />
      </mesh>

      {/* Subtle highlight ring when selected from Mini Stack Ladder */}
      {isHighlighted && (
        <mesh position={[0, profile.height + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[profile.radius + 0.03, profile.radius + 0.08, 48]} />
          <meshBasicMaterial color="#E05A47" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Floating TOP callout tag */}
      {isTop && (
        <Html
          position={[profile.radius + 0.18, profile.height + 0.04, 0]}
          center={false}
          distanceFactor={6.2}
          zIndexRange={[10, 0]}
        >
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full bg-[#1C1917]/92 px-3 py-1 text-xs font-semibold text-white shadow-lg backdrop-blur-sm border border-white/15">
            ← TOP: {plate.label}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Upgraded 3D procedural hand rig gesture with rounded knuckle bumps,
 * matte fingernail planes, and a dark-leather wristwatch strap/cuff.
 */
export function HandRigCue({ action }) {
  const groupRef = useRef();
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    if (!groupRef.current || !action) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;

    if (action.type === 'PUSH') {
      const p = Math.min(t / 0.44, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      groupRef.current.position.set(
        0.95 + (1 - ease) * 0.45,
        action.targetY + 0.22 + (1 - ease) * 1.4,
        0.15
      );
      groupRef.current.rotation.set(0, -0.3, -0.25 + p * 0.2);
      groupRef.current.visible = p < 1;
    } else if (action.type === 'POP') {
      const p = Math.min(t / 0.36, 1);
      groupRef.current.position.set(
        0.85 + p * 1.1,
        action.targetY + 0.15 + Math.sin(p * Math.PI) * 0.55,
        0.1 + p * 0.55
      );
      groupRef.current.rotation.set(0, -0.2, 0.15 - p * 0.55);
      groupRef.current.visible = p < 1;
    }
  });

  if (!action) return null;

  return (
    <group ref={groupRef}>
      {/* Forearm */}
      <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.088, 0.5, 10, 18]} />
        <meshStandardMaterial color="#E5B998" roughness={0.62} />
      </mesh>
      {/* Palm */}
      <mesh position={[0.06, 0, 0]} scale={[1.15, 0.52, 1.05]} castShadow>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#E5B998" roughness={0.62} />
      </mesh>
      {/* Knuckle bumps + subtle matte fingernail planes */}
      {[-0.065, -0.022, 0.022, 0.065].map((z, idx) => (
        <group key={idx} position={[-0.06, 0.01, z]}>
          {/* Knuckle */}
          <mesh>
            <sphereGeometry args={[0.026, 10, 10]} />
            <meshStandardMaterial color="#DBA986" roughness={0.65} />
          </mesh>
          {/* Finger */}
          <mesh position={[-0.055, -0.008, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.019, 0.075, 6, 10]} />
            <meshStandardMaterial color="#E5B998" roughness={0.62} />
          </mesh>
          {/* Matte fingernail plane */}
          <mesh position={[-0.095, 0.006, 0]}>
            <boxGeometry args={[0.024, 0.008, 0.024]} />
            <meshStandardMaterial color="#F2D7C7" roughness={0.45} />
          </mesh>
        </group>
      ))}
      {/* Dark-leather wristwatch strap + brushed dial */}
      <mesh position={[0.31, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.094, 0.094, 0.06, 20]} />
        <meshStandardMaterial color="#3B2A20" roughness={0.72} />
      </mesh>
      <mesh position={[0.31, 0.095, 0]}>
        <cylinderGeometry args={[0.038, 0.038, 0.016, 18]} />
        <meshStandardMaterial color="#C8A252" roughness={0.28} metalness={0.85} />
      </mesh>
      {/* Sage sleeve cuff */}
      <mesh position={[0.72, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.105, 0.105, 0.22, 18]} />
        <meshStandardMaterial color="#6F8773" roughness={0.86} />
      </mesh>
    </group>
  );
}

/**
 * 2-Phase Popped Plate:
 * Phase 1 (0–250ms): Fling upward & off toward open right-front (+X, +Z) with fast spin.
 * Phase 2 (250–950ms): Shatter into 10 two-tone ceramic shards (glaze outer + warm bisque clay inner).
 */
export function PoppedPlate({ item, onComplete, onShatter }) {
  const plateRef = useRef();
  const shardsGroupRef = useRef();
  const elapsedRef = useRef(0);
  const shatteredRef = useRef(false);
  const completedRef = useRef(false);

  const plateGeo = useMemo(() => getPlateGeometry(item.typeId), [item.typeId]);

  const shards = useMemo(() => {
    return Array.from({ length: 10 }).map((_, i) => {
      const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 1.6 + Math.random() * 2.0;
      return {
        pos: new THREE.Vector3(0, 0, 0),
        vel: new THREE.Vector3(
          Math.cos(angle) * speed + 0.85,
          1.4 + Math.random() * 1.9,
          Math.sin(angle) * speed + 0.5
        ),
        rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        scale: 0.14 + Math.random() * 0.1,
        isInnerClay: i % 2 === 1,
      };
    });
  }, []);

  const shardGeo = useMemo(() => new THREE.TetrahedronGeometry(1, 0), []);

  useFrame((_, delta) => {
    if (completedRef.current) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;

    if (t < 0.25) {
      const p = t / 0.25;
      if (plateRef.current) {
        plateRef.current.position.set(
          p * 1.95,
          item.startY + Math.sin(p * Math.PI) * 1.3 + p * 0.35,
          p * 1.15
        );
        plateRef.current.rotation.set(p * 2.3, p * 4.6, -p * 1.7);
      }
      return;
    }

    if (!shatteredRef.current) {
      shatteredRef.current = true;
      if (plateRef.current) plateRef.current.visible = false;
      if (shardsGroupRef.current) {
        shardsGroupRef.current.visible = true;
        shardsGroupRef.current.position.set(1.95, item.startY + 0.35, 1.15);
      }
      onShatter?.();
    }

    const shardT = t - 0.25;
    const duration = 0.7;
    const opacity = Math.max(0, 1 - Math.pow(shardT / duration, 1.6));

    if (shardsGroupRef.current) {
      const worldOffsetY = item.startY + 0.35;
      shardsGroupRef.current.children.forEach((mesh, idx) => {
        const s = shards[idx];
        s.vel.y -= 9.8 * dt;
        s.pos.addScaledVector(s.vel, dt);

        const worldY = worldOffsetY + s.pos.y;
        if (worldY < 0.03) {
          s.pos.y = 0.03 - worldOffsetY;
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

    if (t >= 0.95) {
      completedRef.current = true;
      onComplete?.(item.popId);
    }
  });

  return (
    <group>
      <mesh ref={plateRef} geometry={plateGeo} position={[0, item.startY, 0]} castShadow>
        <meshPhysicalMaterial
          color={item.color}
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
              color={s.isInnerClay ? '#E8D9C5' : item.color}
              roughness={s.isInnerClay ? 0.8 : 0.2}
              clearcoat={s.isInnerClay ? 0 : 0.9}
              transparent
              opacity={1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
