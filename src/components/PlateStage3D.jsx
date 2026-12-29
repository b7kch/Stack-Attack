import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import KitchenEnvironment from './KitchenEnvironment';
import { StackPlate, PoppedPlate, HandRigCue } from './PlateMesh';
import ErrorBoundary from './ErrorBoundary';
import { PLATE_TYPES } from '../utils/plateProfiles';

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
  handAction,
  impactSignal,
  fbxConfig,
  onFbxStatusChange,
}) {
  const { camera } = useThree();
  const worldGroupRef = useRef();
  const shakeRef = useRef(0);
  const lerpingRef = useRef(false);
  const lastInteractRef = useRef(0);
  const desiredCamPos = useRef(new THREE.Vector3(0.4, 2.35, 5.2));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.58, 0));

  const stackTopY = stack.length > 0
    ? stack[stack.length - 1].restingY + (PLATE_TYPES[stack[stack.length - 1].typeId]?.height || 0.14)
    : 0.15;

  // Smart auto-frame when stack height changes
  useEffect(() => {
    if (!autoFrame) return;
    const midY = Math.max(0.55, stackTopY * 0.48);
    const dist = Math.min(10.5, 4.9 + Math.max(0, stackTopY - 0.8) * 1.45);
    desiredTarget.current.set(0, midY, 0);
    desiredCamPos.current.set(0.45, midY + 1.55 + Math.max(0, stackTopY - 1) * 0.25, dist);
    lerpingRef.current = true;
  }, [stackTopY, autoFrame]);

  // View preset buttons (Front / Side / Top / Reset)
  useEffect(() => {
    if (!viewCommand) return;
    const midY = Math.max(0.55, stackTopY * 0.48);
    const dist = Math.min(10.5, 4.9 + Math.max(0, stackTopY - 0.8) * 1.45);
    if (viewCommand.type === 'front' || viewCommand.type === 'reset') {
      desiredTarget.current.set(0, midY, 0);
      desiredCamPos.current.set(0.35, midY + 1.55, dist);
    } else if (viewCommand.type === 'side') {
      desiredTarget.current.set(0, midY, 0);
      desiredCamPos.current.set(dist * 0.82, midY + 1.2, dist * 0.55);
    } else if (viewCommand.type === 'top') {
      desiredTarget.current.set(0, midY * 0.6, 0);
      desiredCamPos.current.set(0.05, Math.max(4.8, stackTopY + 3.4), 1.6);
    }
    lerpingRef.current = true;
  }, [viewCommand, stackTopY]);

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

      {/* 100% Procedural Environment Reflections (No external HDRI) */}
      <Environment resolution={256} frames={1}>
        {/* Bright warm morning window panel on the left */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#FFF3D6"
          position={[-6, 3.2, 1.5]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 4, 1]}
        />
        {/* Soft overhead kitchen pendant strip */}
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#FFFFFF"
          position={[0, 6.5, 0.5]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 2.2, 1]}
        />
        {/* Cool sky fill above */}
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#DCE9F5"
          position={[4, 5, -3]}
          rotation={[Math.PI / 3, 0, 0]}
          scale={8}
        />
        {/* Warm oak bounce plane below */}
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#C49A6C"
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[16, 12, 1]}
        />
      </Environment>

      {/* Soft sunlit lighting with balanced bounce */}
      <hemisphereLight args={['#FFF8EE', '#C49A6C', 1.15]} />
      <directionalLight
        position={[-5.0, 6.8, 4.4]}
        intensity={1.35}
        color="#FFF6E8"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-radius={4}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-6.5}
        shadow-camera-right={6.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
        shadow-bias={-0.0008}
      />
      <directionalLight position={[4.5, 3.5, 3.0]} intensity={0.4} color="#EBF2FA" />

      <group ref={worldGroupRef}>
        <KitchenEnvironment
          isEmpty={stack.length === 0}
          fbxConfig={fbxConfig}
          onFbxStatusChange={onFbxStatusChange}
        />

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
            onComplete={onPopComplete}
            onShatter={onShatter}
          />
        ))}

        <HandRigCue key={handAction?.id || 'idle'} action={handAction} />
      </group>

      <OrbitControls
        ref={controlsRef}
        enablePan={true}
        screenSpacePanning={true}
        enableZoom={true}
        minDistance={2.8}
        maxDistance={12}
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.08}
        minAzimuthAngle={-Math.PI / 4.2}
        maxAzimuthAngle={Math.PI / 4.2}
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
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        camera={{ position: [0.4, 2.35, 5.2], fov: 38 }}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      >
        <SceneContent {...props} controlsRef={controlsRef} />
      </Canvas>
    </ErrorBoundary>
  );
}
