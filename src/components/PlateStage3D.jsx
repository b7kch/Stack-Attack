import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import KitchenEnvironment from './KitchenEnvironment';
import { StackPlate, PoppedPlate } from './PlateMesh';
import ErrorBoundary from './ErrorBoundary';
import { PLATE_TYPES } from '../utils/plateProfiles';

/**
 * Lightweight sunlit volumetric beams + 35 golden drifting dust motes.
 */
function SunlitAtmosphere() {
  const pointsRef = useRef();
  const count = 35;

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -6.2 + Math.random() * 6.5;
      arr[i * 3 + 1] = 0.2 + Math.random() * 3.2;
      arr[i * 3 + 2] = -1.2 + Math.random() * 3.0;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const attr = pointsRef.current.geometry.attributes.position;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let x = attr.getX(i) + delta * 0.025;
      let y = attr.getY(i) + Math.sin(t * 0.55 + i) * 0.0009;
      if (x > 1.2) x = -6.2;
      if (y > 3.5) y = 0.2;
      attr.setXYZ(i, x, y, attr.getZ(i));
    }
    attr.needsUpdate = true;
  });

  return (
    <group pointerEvents="none">
      {/* 2-3 ultra-subtle additive diagonal sunbeams from upper-left */}
      <mesh position={[-4.5, 2.2, 0.2]} rotation={[0.08, 0.22, -0.58]}>
        <planeGeometry args={[1.9, 6.2]} />
        <meshBasicMaterial
          color="#FFF2D6"
          transparent
          opacity={0.05}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[-3.3, 2.0, 0.5]} rotation={[0.05, 0.18, -0.56]}>
        <planeGeometry args={[1.2, 5.8]} />
        <meshBasicMaterial
          color="#FFE8BE"
          transparent
          opacity={0.04}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ~35 drifting warm golden dust motes */}
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#FFEBB3"
          size={0.036}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

function SceneContent({
  stack,
  stackLimit,
  poppedPlates,
  onPopComplete,
  onShatter,
  shakeTrigger,
  controlsRef,
  autoFrame,
  onUserCameraInteract,
  viewCommand,
  highlightedId,
  peekingTop,
  impactSignal,
  fbxConfig,
  onFbxStatusChange,
  stackAnchor,
  onSurfaceDetected,
}) {
  const { camera } = useThree();
  const worldGroupRef = useRef();
  const shakeRef = useRef(0);
  const lerpingRef = useRef(false);
  const lastInteractRef = useRef(0);
  const desiredCamPos = useRef(new THREE.Vector3(stackAnchor.x + 1.15, stackAnchor.y + 1.85, stackAnchor.z + 4.45));
  const desiredTarget = useRef(new THREE.Vector3(stackAnchor.x, stackAnchor.y + 0.38, stackAnchor.z));

  const stackScale = 0.66;
  const stackTopY = stack.length > 0
    ? stackAnchor.y + (stack[stack.length - 1].restingY - stackAnchor.y + (PLATE_TYPES[stack[stack.length - 1].typeId]?.height || 0.14)) * stackScale
    : stackAnchor.y + 0.15;

  // Smart auto-frame aimed directly at the plate stack
  useEffect(() => {
    if (!autoFrame) return;
    const midY = Math.max(stackAnchor.y + 0.35, (stackAnchor.y + stackTopY) * 0.52);
    const heightSpan = Math.max(0, stackTopY - stackAnchor.y - 0.65);
    const dist = Math.min(12, 4.4 + heightSpan * 1.6);
    desiredTarget.current.set(stackAnchor.x, midY, stackAnchor.z);
    desiredCamPos.current.set(stackAnchor.x + 1.15, midY + 1.45 + heightSpan * 0.28, stackAnchor.z + dist);
    lerpingRef.current = true;
  }, [stackTopY, stackAnchor.x, stackAnchor.y, stackAnchor.z, autoFrame]);

  // View preset buttons (Front / Side / Top / Reset) centered directly on the plates
  useEffect(() => {
    if (!viewCommand) return;
    const midY = Math.max(stackAnchor.y + 0.35, (stackAnchor.y + stackTopY) * 0.52);
    const heightSpan = Math.max(0, stackTopY - stackAnchor.y - 0.65);
    const dist = Math.min(12, 4.4 + heightSpan * 1.6);
    if (viewCommand.type === 'front' || viewCommand.type === 'reset') {
      desiredTarget.current.set(stackAnchor.x, midY, stackAnchor.z);
      desiredCamPos.current.set(stackAnchor.x + 1.15, midY + 1.45, stackAnchor.z + dist);
    } else if (viewCommand.type === 'side') {
      desiredTarget.current.set(stackAnchor.x, midY, stackAnchor.z);
      desiredCamPos.current.set(stackAnchor.x + dist * 0.82, midY + 1.1, stackAnchor.z + dist * 0.48);
    } else if (viewCommand.type === 'top') {
      desiredTarget.current.set(stackAnchor.x, stackAnchor.y + 0.15, stackAnchor.z);
      desiredCamPos.current.set(stackAnchor.x + 0.1, Math.max(stackAnchor.y + 3.9, stackTopY + 3.0), stackAnchor.z + 1.35);
    }
    lerpingRef.current = true;
  }, [viewCommand, stackTopY, stackAnchor.x, stackAnchor.y, stackAnchor.z]);

  useEffect(() => {
    if (shakeTrigger > 0) {
      shakeRef.current = 1.0;
    }
  }, [shakeTrigger]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Smooth camera auto-frame / preset lerp
    if (lerpingRef.current && controlsRef.current) {
      const k = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(desiredCamPos.current, k);
      controlsRef.current.target.lerp(desiredTarget.current, k);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredCamPos.current) < 0.025 &&
        controlsRef.current.target.distanceTo(desiredTarget.current) < 0.025
      ) {
        lerpingRef.current = false;
      }
    } else if (t - lastInteractRef.current > 4.0 && controlsRef.current) {
      // Ultra-subtle idle camera breathing (cancels immediately on user drag/pan/zoom)
      camera.position.x += Math.sin(t * 0.45) * 0.0008;
      camera.position.y += Math.cos(t * 0.38) * 0.0005;
      controlsRef.current.update();
    }

    // Brief micro camera shake on shatter
    if (worldGroupRef.current) {
      if (shakeRef.current > 0.001) {
        const mag = shakeRef.current * 0.04;
        worldGroupRef.current.position.set(
          (Math.random() - 0.5) * mag,
          (Math.random() - 0.5) * mag,
          0
        );
        shakeRef.current *= Math.exp(-14 * dt);
      } else {
        worldGroupRef.current.position.set(0, 0, 0);
      }
    }
  });

  return (
    <>
      <color attach="background" args={['#FFF9F2']} />
      <fog attach="fog" args={['#FFF9F2', 11, 24]} />

      {/* Reflective Morning Window Environment (Lightformer panels) */}
      <Environment resolution={256} frames={1}>
        {/* Large bright sunlit window panel on left */}
        <Lightformer
          form="rect"
          intensity={4.2}
          color="#FFF2DC"
          position={[-6.5, 3.4, 2.0]}
          rotation={[0, Math.PI / 2.2, 0]}
          scale={[6.5, 4.5, 1]}
        />
        {/* Soft warm sky overhead strip */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFF8EC"
          position={[0, 6.8, 0.5]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[7, 2.6, 1]}
        />
        {/* Cool sky rim fill */}
        <Lightformer
          form="ring"
          intensity={1.15}
          color="#D6E8FF"
          position={[5, 5, -3]}
          rotation={[Math.PI / 3, 0, 0]}
          scale={8}
        />
        {/* Bright cream/marble bounce plane below */}
        <Lightformer
          form="rect"
          intensity={1.25}
          color="#E8DFCE"
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[16, 12, 1]}
        />
      </Environment>

      {/* Natural Bouncing Sunlight (Lightweight Fake GI) */}
      <hemisphereLight args={['#FFF7EA', '#D9C8B0', 1.1]} />
      <directionalLight
        position={[-6.5, 5.2, 4.0]}
        intensity={2.6}
        color="#FFE8C8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-radius={4}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* Shadow-less warm counter-bounce fill light */}
      <pointLight position={[-3.2, 0.4, 1.5]} intensity={0.85} distance={7.5} color="#FFE0B5" />
      {/* Faint cool sky rim fill from back-right */}
      <directionalLight position={[5.5, 3.8, -2.5]} intensity={0.45} color="#D6E8FF" />

      <group ref={worldGroupRef}>
        <KitchenEnvironment
          isEmpty={stack.length === 0}
          fbxConfig={fbxConfig}
          onFbxStatusChange={onFbxStatusChange}
          onSurfaceDetected={onSurfaceDetected}
          stackAnchor={stackAnchor}
        />

        <SunlitAtmosphere />

        {/* Plate stack & popped shatter arc scaled 0.66x onto open left FBX marble corner */}
        <group position={[stackAnchor.x, stackAnchor.y, stackAnchor.z]} scale={[0.66, 0.66, 0.66]}>
          <group position={[0, -stackAnchor.y, 0]}>
            {stack.map((plate, index) => (
              <StackPlate
                key={plate.id}
                plate={plate}
                index={index}
                stackLength={stack.length}
                isTop={index === stack.length - 1}
                isHighlighted={highlightedId === plate.id}
                isPeeking={peekingTop && index === stack.length - 1}
                impactSignal={impactSignal}
              />
            ))}

            {poppedPlates.map((item) => (
              <PoppedPlate
                key={item.popId}
                item={item}
                counterTopY={stackAnchor.y}
                onComplete={onPopComplete}
                onShatter={onShatter}
              />
            ))}
          </group>
        </group>
      </group>

      <OrbitControls
        ref={controlsRef}
        enablePan={true}
        screenSpacePanning={true}
        enableZoom={true}
        minDistance={2.2}
        maxDistance={16}
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.08}
        minAzimuthAngle={-Math.PI / 2.2}
        maxAzimuthAngle={Math.PI / 2.2}
        onStart={() => {
          lerpingRef.current = false;
          lastInteractRef.current = performance.now() / 1000;
          onUserCameraInteract?.();
        }}
      />
    </>
  );
}

export default function PlateStage3D(props) {
  const controlsRef = useRef();

  return (
    <ErrorBoundary title="3D Stage Error (WebGL / Three.js)">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        camera={{ position: [-3.5, 1.85, 4.8], fov: 42, near: 0.1 }}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      >
        <SceneContent {...props} controlsRef={controlsRef} />
      </Canvas>
    </ErrorBoundary>
  );
}
