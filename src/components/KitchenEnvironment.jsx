import React, { useMemo, useRef, Suspense, useState, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, useTexture } from '@react-three/drei';
import FbxKitchen from './FbxKitchen';
import {
  createOakWoodTextures,
  createSubwayTileTextures,
  createCorkTrivetTextures,
} from '../utils/textures';
import { DEFAULT_TRIVET_HEIGHT } from '../utils/plateProfiles';

/**
 * Silent error boundary so missing /kitchen-bg.png falls back seamlessly
 * to the sculpted procedural kitchen wall.
 */
class BackdropErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onMissing?.();
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Optional local photographic backdrop (/kitchen-bg.png) wrapped onto a curved
 * open-ended cylinder segment behind the counter edge for 2.5D parallax.
 */
function PhotoBackdropMesh({ onLoaded }) {
  const tex = useTexture('/kitchen-bg.png', (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    onLoaded?.(loaded);
  });
  return (
    <mesh position={[0, 2.5, 1.2]} rotation={[0, Math.PI, 0]}>
      <cylinderGeometry args={[7.2, 7.2, 6.2, 48, 1, true, -Math.PI * 0.42, Math.PI * 0.84]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} color="#FFF8F0" toneMapped={false} />
    </mesh>
  );
}

/**
 * Cream-and-brass wall clock synced to real local time (new Date()).
 */
function WallClock({ position }) {
  const hourRef = useRef();
  const minuteRef = useRef();
  const secondRef = useRef();

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;

    if (secondRef.current) secondRef.current.rotation.z = -(s / 60) * Math.PI * 2;
    if (minuteRef.current) minuteRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (hourRef.current) hourRef.current.rotation.z = -(h / 12) * Math.PI * 2;
  });

  return (
    <group position={position}>
      {/* Brass outer rim */}
      <mesh castShadow>
        <torusGeometry args={[0.42, 0.032, 16, 48]} />
        <meshStandardMaterial color="#C8A252" roughness={0.28} metalness={0.85} />
      </mesh>
      {/* Cream dial */}
      <mesh position={[0, 0, -0.01]}>
        <circleGeometry args={[0.41, 48]} />
        <meshStandardMaterial color="#FAF7F0" roughness={0.55} />
      </mesh>
      {/* Hour tick marks */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 0.34, Math.cos(a) * 0.34, 0.005]}
            rotation={[0, 0, -a]}
          >
            <boxGeometry args={[i % 3 === 0 ? 0.02 : 0.01, i % 3 === 0 ? 0.065 : 0.035, 0.01]} />
            <meshStandardMaterial color="#3A3532" roughness={0.6} />
          </mesh>
        );
      })}
      {/* Hour hand */}
      <group ref={hourRef} position={[0, 0, 0.012]}>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.024, 0.22, 0.01]} />
          <meshStandardMaterial color="#1C1917" roughness={0.4} />
        </mesh>
      </group>
      {/* Minute hand */}
      <group ref={minuteRef} position={[0, 0, 0.018]}>
        <mesh position={[0, 0.145, 0]}>
          <boxGeometry args={[0.016, 0.31, 0.01]} />
          <meshStandardMaterial color="#1C1917" roughness={0.4} />
        </mesh>
      </group>
      {/* Second hand (terracotta accent) */}
      <group ref={secondRef} position={[0, 0, 0.024]}>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.007, 0.34, 0.008]} />
          <meshStandardMaterial color="#E05A47" roughness={0.4} />
        </mesh>
      </group>
      {/* Brass center pin */}
      <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.015, 16]} />
        <meshStandardMaterial color="#C8A252" roughness={0.25} metalness={0.9} />
      </mesh>
    </group>
  );
}

/**
 * Soft curling steam wisps above kettle spout & ceramic mug.
 */
function SteamWisps({ origin, count = 4, height = 0.65 }) {
  const groupRef = useRef();
  const offsets = useMemo(
    () => Array.from({ length: count }).map((_, i) => i / count),
    [count]
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((mesh, i) => {
      const phase = (t * 0.42 + offsets[i]) % 1;
      mesh.position.y = phase * height;
      mesh.position.x = Math.sin(phase * 6.2 + i * 1.4) * 0.045;
      mesh.position.z = Math.cos(phase * 4.8 + i) * 0.03;
      const scale = 0.6 + phase * 1.45;
      mesh.scale.set(scale, scale, scale);
      if (mesh.material) {
        mesh.material.opacity = Math.sin(phase * Math.PI) * 0.22;
      }
    });
  });

  return (
    <group ref={groupRef} position={origin}>
      {offsets.map((_, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.14} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Slowly drifting warm dust motes inside the diagonal morning sunbeam.
 */
function DustMotes({ count = 40 }) {
  const pointsRef = useRef();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -3.8 + Math.random() * 6.5;
      arr[i * 3 + 1] = 0.4 + Math.random() * 3.0;
      arr[i * 3 + 2] = -2.0 + Math.random() * 3.6;
    }
    return arr;
  }, [count]);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const attr = pointsRef.current.geometry.attributes.position;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) + Math.sin(t * 0.5 + i) * 0.0012;
      let x = attr.getX(i) + delta * 0.03;
      if (x > 3.2) x = -3.8;
      if (y > 3.6) y = 0.4;
      attr.setXYZ(i, x, y, attr.getZ(i));
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#FFF3CC"
        size={0.032}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </points>
  );
}

/**
 * Procedural Modern Country Kitchen wall (fallback when /kitchen-bg.png is absent).
 */
function ProceduralBackWall({ tileMaps, oakMaps }) {
  return (
    <group>
      {/* Glossy Cream Subway-Tile Backsplash with beveled bump & glossy/matte roughnessMap */}
      <mesh position={[0, 2.7, -2.42]} receiveShadow>
        <planeGeometry args={[18, 6.2]} />
        <meshStandardMaterial
          map={tileMaps.map}
          bumpMap={tileMaps.bumpMap}
          bumpScale={0.015}
          roughnessMap={tileMaps.roughnessMap}
          roughness={0.85}
          metalness={0.02}
        />
      </mesh>

      {/* Framed Kitchen Window on Far Back-Left throwing soft daylight */}
      <group position={[-4.6, 2.65, -2.38]}>
        <RoundedBox args={[2.7, 2.35, 0.08]} radius={0.02} smoothness={2}>
          <meshStandardMaterial color="#F5F2EB" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[2.42, 2.08]} />
          <meshBasicMaterial color="#FFF7E8" />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.06, 2.1, 0.04]} />
          <meshStandardMaterial color="#F5F2EB" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.1, 0.05]}>
          <boxGeometry args={[2.45, 0.06, 0.04]} />
          <meshStandardMaterial color="#F5F2EB" roughness={0.5} />
        </mesh>
      </group>

      {/* Cream & Brass Wall Clock synced to real local time */}
      <WallClock position={[3.65, 2.55, -2.36]} />

      {/* Floating Honey-Oak Shelf with RoundedBox edges */}
      <group position={[0.25, 2.18, -2.06]}>
        <RoundedBox args={[5.4, 0.1, 0.65]} radius={0.02} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial
            map={oakMaps.map}
            bumpMap={oakMaps.bumpMap}
            bumpScale={0.01}
            roughnessMap={oakMaps.roughnessMap}
            roughness={0.7}
          />
        </RoundedBox>

        {/* Spice Jar 1 */}
        <group position={[-1.9, 0.2, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.3, 24]} />
            <meshPhysicalMaterial color="#EFECE6" roughness={0.2} clearcoat={0.8} />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.115, 0.115, 0.05, 24]} />
            <meshStandardMaterial color="#B5895A" roughness={0.7} />
          </mesh>
        </group>

        {/* Spice Jar 2 */}
        <group position={[-1.55, 0.18, 0.03]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.26, 24]} />
            <meshPhysicalMaterial color="#D9624B" roughness={0.2} clearcoat={0.85} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.105, 0.105, 0.05, 24]} />
            <meshStandardMaterial color="#B5895A" roughness={0.7} />
          </mesh>
        </group>

        {/* Glass Storage Canister */}
        <group position={[1.95, 0.24, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.13, 0.13, 0.38, 24]} />
            <meshPhysicalMaterial color="#E6DDD0" roughness={0.18} clearcoat={0.9} />
          </mesh>
          <mesh position={[0, 0.21, 0]}>
            <cylinderGeometry args={[0.135, 0.135, 0.06, 24]} />
            <meshStandardMaterial color="#6F8773" roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function KitchenEnvironment({
  isEmpty,
  onPhotoBackdropLoaded,
  fbxConfig,
  onFbxStatusChange,
  onSurfaceDetected,
  stackAnchor = { x: -2.45, y: 0, z: 0.25 },
}) {
  const oakMaps = useMemo(() => createOakWoodTextures(), []);
  const tileMaps = useMemo(() => createSubwayTileTextures(), []);
  const corkMaps = useMemo(() => createCorkTrivetTextures(), []);
  const herbsRef = useRef();
  const [fbxLoaded, setFbxLoaded] = useState(false);
  const [fbxFailed, setFbxFailed] = useState(false);

  const handleFbxStatus = useCallback(
    (statusObj) => {
      if (statusObj.state === 'loaded') {
        setFbxLoaded(true);
        setFbxFailed(false);
      } else if (statusObj.state === 'error') {
        setFbxFailed(true);
      }
      onFbxStatusChange?.(statusObj);
    },
    [onFbxStatusChange]
  );

  // Only show procedural wall/appliances if user explicitly turns OFF showFbx
  const useFbx = Boolean(fbxConfig?.showFbx && fbxLoaded);
  const showProcCounter = fbxConfig ? fbxConfig.showProceduralCounter : true;

  // Gentle breeze sway on herb pot leaves
  useFrame((state) => {
    if (!herbsRef.current) return;
    const t = state.clock.elapsedTime;
    herbsRef.current.rotation.z = Math.sin(t * 1.1) * 0.045;
    herbsRef.current.rotation.x = Math.cos(t * 0.85) * 0.025;
  });

  // Capacity ring geometry
  const dashedRingGeo = useMemo(() => {
    const pts = [];
    const radius = 1.24;
    const segments = 72;
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  // LatheGeometry: Curved retro kettle
  const kettleGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.25, 0),
      new THREE.Vector2(0.28, 0.08),
      new THREE.Vector2(0.25, 0.28),
      new THREE.Vector2(0.17, 0.42),
      new THREE.Vector2(0.15, 0.48),
      new THREE.Vector2(0.08, 0.52),
      new THREE.Vector2(0, 0.52),
    ];
    const g = new THREE.LatheGeometry(pts, 36);
    g.computeVertexNormals();
    return g;
  }, []);

  // TubeGeometry: Kettle gooseneck spout
  const spoutGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.21, 0.14, 0),
      new THREE.Vector3(0.32, 0.22, 0),
      new THREE.Vector3(0.35, 0.36, 0),
      new THREE.Vector3(0.42, 0.43, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.024, 12, false);
  }, []);

  // LatheGeometry: Sculpted ceramic mug
  const mugGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.13, 0.04),
      new THREE.Vector2(0.135, 0.24),
      new THREE.Vector2(0.128, 0.26),
      new THREE.Vector2(0.112, 0.24),
      new THREE.Vector2(0.105, 0.03),
      new THREE.Vector2(0, 0.03),
    ];
    const g = new THREE.LatheGeometry(pts, 32);
    g.computeVertexNormals();
    return g;
  }, []);

  // TubeGeometry: Mug curved handle
  const mugHandleGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.125, 0.2, 0),
      new THREE.Vector3(0.21, 0.18, 0),
      new THREE.Vector3(0.21, 0.08, 0),
      new THREE.Vector3(0.122, 0.06, 0),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.018, 10, false);
  }, []);

  // LatheGeometry: Ceramic utensil crock
  const crockGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.17, 0),
      new THREE.Vector2(0.21, 0.08),
      new THREE.Vector2(0.215, 0.42),
      new THREE.Vector2(0.195, 0.5),
      new THREE.Vector2(0.215, 0.53),
      new THREE.Vector2(0.18, 0.53),
      new THREE.Vector2(0.175, 0.04),
      new THREE.Vector2(0, 0.04),
    ];
    const g = new THREE.LatheGeometry(pts, 32);
    g.computeVertexNormals();
    return g;
  }, []);

  // LatheGeometry: Curved fruit/veg bowl
  const bowlGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.28, 0),
      new THREE.Vector2(0.42, 0.08),
      new THREE.Vector2(0.5, 0.22),
      new THREE.Vector2(0.46, 0.23),
      new THREE.Vector2(0.38, 0.11),
      new THREE.Vector2(0.24, 0.04),
      new THREE.Vector2(0, 0.04),
    ];
    const g = new THREE.LatheGeometry(pts, 36);
    g.computeVertexNormals();
    return g;
  }, []);

  // LatheGeometry: Terracotta basil planter
  const potGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.16, 0),
      new THREE.Vector2(0.21, 0.3),
      new THREE.Vector2(0.24, 0.34),
      new THREE.Vector2(0.24, 0.42),
      new THREE.Vector2(0.20, 0.42),
      new THREE.Vector2(0.19, 0.35),
      new THREE.Vector2(0, 0.35),
    ];
    const g = new THREE.LatheGeometry(pts, 32);
    g.computeVertexNormals();
    return g;
  }, []);

  const proceduralFallback = <ProceduralBackWall tileMaps={tileMaps} oakMaps={oakMaps} />;

  return (
    <group>
      {/* 0. Custom FBX Kitchen Model (/models/kitchenfbx.fbx) — explicit status, no silent swallow */}
      <FbxKitchen
        visible={Boolean(fbxConfig?.showFbx)}
        scaleMultiplier={fbxConfig?.scale ?? 1}
        offset={[
          fbxConfig?.offsetX ?? 0,
          fbxConfig?.offsetY ?? 0,
          fbxConfig?.offsetZ ?? 0,
        ]}
        rotationYDeg={fbxConfig?.rotationY ?? 0}
        showDebugHelpers={Boolean(fbxConfig?.showDebugHelpers)}
        onStatusChange={handleFbxStatus}
        onSurfaceDetected={onSurfaceDetected}
      />

      {/* 1. Wide Honey-Oak Butcher Block Countertop (or invisible shadow-catcher when hidden) */}
      {showProcCounter ? (
        <>
          <mesh position={[0, -0.15, 0.25]} receiveShadow castShadow>
            <boxGeometry args={[15.5, 0.3, 5.4]} />
            <meshStandardMaterial
              map={oakMaps.map}
              bumpMap={oakMaps.bumpMap}
              bumpScale={0.014}
              roughnessMap={oakMaps.roughnessMap}
              roughness={0.82}
              metalness={0.03}
            />
          </mesh>

          {/* Beveled front oak trim */}
          <mesh position={[0, -0.02, 2.94]} rotation={[Math.PI / 4, 0, 0]} receiveShadow>
            <boxGeometry args={[15.5, 0.06, 0.06]} />
            <meshStandardMaterial map={oakMaps.map} roughness={0.62} />
          </mesh>

          {/* Sage-Green Shaker Lower Cabinets (#6F8773) with Brass Knobs */}
          <group position={[0, -1.52, 0.05]}>
            <mesh receiveShadow>
              <boxGeometry args={[15.2, 2.45, 4.9]} />
              <meshStandardMaterial color="#6F8773" roughness={0.78} metalness={0.02} />
            </mesh>
            {[-4.2, -2.1, 0, 2.1, 4.2].map((x, idx) => (
              <group key={idx} position={[x, 0.2, 2.46]}>
                <mesh>
                  <boxGeometry args={[1.82, 1.65, 0.04]} />
                  <meshStandardMaterial color="#637A67" roughness={0.8} />
                </mesh>
                <mesh position={[idx % 2 === 0 ? 0.68 : -0.68, 0.55, 0.05]}>
                  <sphereGeometry args={[0.045, 16, 16]} />
                  <meshStandardMaterial color="#C8A252" roughness={0.28} metalness={0.82} />
                </mesh>
              </group>
            ))}
          </group>
        </>
      ) : (
        /* Warm honey-oak fallback counter beneath the FBX kitchen (only visible before FBX covers it) + shadow catcher */
        <group>
          {!useFbx && (
            <mesh position={[stackAnchor.x + 1.5, stackAnchor.y - 0.106, stackAnchor.z]} receiveShadow>
              <boxGeometry args={[16, 0.18, 6.2]} />
              <meshStandardMaterial
                map={oakMaps.map}
                bumpMap={oakMaps.bumpMap}
                bumpScale={0.012}
                roughnessMap={oakMaps.roughnessMap}
                roughness={0.78}
                metalness={0.02}
              />
            </mesh>
          )}
          <mesh position={[stackAnchor.x + 1.5, stackAnchor.y + 0.002, stackAnchor.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[16, 6]} />
            <shadowMaterial transparent opacity={0.28} />
          </mesh>
        </group>
      )}

      {/* 2. Stack Anchor Mat: Subtle woven sage-linen prep mat + circular cork trivet */}
      <group position={[stackAnchor.x, stackAnchor.y, stackAnchor.z]} scale={[0.66, 0.66, 0.66]}>
        {/* Woven sage-linen rectangular prep mat seated flush below cork trivet */}
        <RoundedBox
          args={[3.1, 0.016, 2.55]}
          radius={0.05}
          smoothness={3}
          position={[0, -0.008, 0]}
          receiveShadow
        >
          <meshStandardMaterial color="#7C9284" roughness={0.92} metalness={0.0} />
        </RoundedBox>
        {/* Subtle warm stitched border accent */}
        <RoundedBox
          args={[2.92, 0.018, 2.37]}
          radius={0.04}
          smoothness={2}
          position={[0, -0.006, 0]}
          receiveShadow
        >
          <meshStandardMaterial color="#8BA092" roughness={0.94} metalness={0.0} />
        </RoundedBox>

        <mesh position={[0, DEFAULT_TRIVET_HEIGHT / 2, 0]} receiveShadow>
          <cylinderGeometry args={[1.08, 1.12, DEFAULT_TRIVET_HEIGHT, 56]} />
          <meshStandardMaterial
            map={corkMaps.map}
            bumpMap={corkMaps.bumpMap}
            bumpScale={0.012}
            roughness={0.92}
            metalness={0.0}
          />
        </mesh>

        {/* Subtle capacity/target dashed ring */}
        <line
          geometry={dashedRingGeo}
          position={[0, DEFAULT_TRIVET_HEIGHT + 0.003, 0]}
          onUpdate={(line) => line.computeLineDistances()}
        >
          <lineDashedMaterial
            color={isEmpty ? '#E05A47' : '#A8A29E'}
            dashSize={isEmpty ? 0.14 : 0.09}
            gapSize={isEmpty ? 0.1 : 0.12}
            transparent
            opacity={isEmpty ? 0.85 : 0.35}
          />
        </line>
      </group>

      {/* Hide procedural backsplash, shelf & appliances when FBX kitchen is active */}
      {!useFbx && (
        <group>
          {/* 3. Hybrid Backdrop: Optional /kitchen-bg.png curved arc OR sculpted procedural wall */}
          <BackdropErrorBoundary fallback={proceduralFallback}>
            <Suspense fallback={proceduralFallback}>
              <PhotoBackdropMesh onLoaded={onPhotoBackdropLoaded} />
            </Suspense>
          </BackdropErrorBoundary>

      {/* Diagonal Sunlit Morning Light Rays + Floating Dust Motes */}
      <mesh position={[-2.6, 2.2, -0.8]} rotation={[0.1, 0.25, -0.58]}>
        <coneGeometry args={[2.2, 6.4, 24, 1, true]} />
        <meshBasicMaterial
          color="#FFF5D6"
          transparent
          opacity={0.055}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <DustMotes count={42} />

      {/* 4. Sculpted Appliances & Props */}
      {/* Stand Mixer (back-left) */}
      <group position={[-3.35, 0, -1.55]} rotation={[0, 0.38, 0]}>
        <RoundedBox args={[0.78, 0.12, 0.5]} radius={0.04} smoothness={3} position={[0, 0.06, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#D9624B" roughness={0.2} clearcoat={0.9} />
        </RoundedBox>
        <RoundedBox args={[0.26, 0.65, 0.42]} radius={0.06} smoothness={3} position={[-0.24, 0.42, 0]} castShadow>
          <meshPhysicalMaterial color="#D9624B" roughness={0.2} clearcoat={0.9} />
        </RoundedBox>
        <mesh position={[0.04, 0.72, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.19, 0.46, 12, 20]} />
          <meshPhysicalMaterial color="#D9624B" roughness={0.2} clearcoat={0.9} />
        </mesh>
        <mesh position={[0.18, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.17, 0.34, 28]} />
          <meshStandardMaterial color="#D6D9DC" roughness={0.22} metalness={0.88} />
        </mesh>
      </group>

      {/* RoundedBox Retro Butter-Yellow 2-Slice Toaster */}
      <group position={[-1.95, 0, -1.65]} rotation={[0, 0.15, 0]}>
        <RoundedBox args={[0.68, 0.44, 0.44]} radius={0.07} smoothness={4} position={[0, 0.22, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#F2DC9B" roughness={0.24} clearcoat={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.62, 0.03, 0.38]} radius={0.01} position={[0, 0.445, 0]}>
          <meshStandardMaterial color="#E2E5E8" roughness={0.18} metalness={0.92} />
        </RoundedBox>
        <mesh position={[0, 0.462, -0.08]}>
          <boxGeometry args={[0.42, 0.01, 0.055]} />
          <meshStandardMaterial color="#292524" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.462, 0.08]}>
          <boxGeometry args={[0.42, 0.01, 0.055]} />
          <meshStandardMaterial color="#292524" roughness={0.9} />
        </mesh>
        <RoundedBox args={[0.07, 0.04, 0.09]} radius={0.015} position={[0.36, 0.28, 0]}>
          <meshStandardMaterial color="#1C1917" roughness={0.45} />
        </RoundedBox>
      </group>

      {/* Sculpted Lathed Electric Kettle + Gooseneck TubeGeometry Spout + Steam */}
      <group position={[1.85, 0, -1.58]} rotation={[0, -0.42, 0]}>
        <mesh geometry={kettleGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#4A6073" roughness={0.18} clearcoat={1.0} clearcoatRoughness={0.06} />
        </mesh>
        <mesh geometry={spoutGeo} castShadow>
          <meshStandardMaterial color="#E2E5E8" roughness={0.18} metalness={0.92} />
        </mesh>
        <mesh position={[0, 0.54, 0]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial color="#E2E5E8" roughness={0.18} metalness={0.92} />
        </mesh>
        <mesh position={[-0.26, 0.28, 0]} rotation={[0, 0, 0.1]}>
          <torusGeometry args={[0.145, 0.026, 10, 22, Math.PI]} />
          <meshStandardMaterial color="#B5895A" roughness={0.7} />
        </mesh>
        <SteamWisps origin={[0.42, 0.46, 0]} count={4} height={0.72} />
      </group>

      {/* Sculpted Ceramic Mug with TubeGeometry Handle + Steam */}
      <group position={[2.45, 0, -1.05]} rotation={[0, -0.65, 0]}>
        <mesh geometry={mugGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#EFECE6" roughness={0.18} clearcoat={0.95} />
        </mesh>
        <mesh geometry={mugHandleGeo} castShadow>
          <meshPhysicalMaterial color="#EFECE6" roughness={0.18} clearcoat={0.95} />
        </mesh>
        <mesh position={[0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.105, 24]} />
          <meshStandardMaterial color="#4B2E1E" roughness={0.25} />
        </mesh>
        <SteamWisps origin={[0, 0.26, 0]} count={3} height={0.48} />
      </group>

      {/* Wooden Knife Block */}
      <group position={[-0.82, 0, -1.68]}>
        <RoundedBox args={[0.28, 0.48, 0.32]} radius={0.025} position={[0, 0.24, 0]} rotation={[-0.18, 0.2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#B5895A" roughness={0.68} />
        </RoundedBox>
        {[-0.07, 0, 0.07].map((x, idx) => (
          <mesh key={idx} position={[x, 0.54, -0.05 + idx * 0.02]} rotation={[-0.2, 0.2, 0]} castShadow>
            <boxGeometry args={[0.03, 0.22, 0.055]} />
            <meshStandardMaterial color="#1C1917" roughness={0.45} />
          </mesh>
        ))}
      </group>

      {/* Sculpted Lathed Utensil Crock */}
      <group position={[-0.28, 0, -1.72]}>
        <mesh geometry={crockGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#EFECE6" roughness={0.3} clearcoat={0.65} />
        </mesh>
        <mesh position={[-0.05, 0.56, 0]} rotation={[0.1, 0, 0.18]} castShadow>
          <cylinderGeometry args={[0.02, 0.016, 0.46, 10]} />
          <meshStandardMaterial color="#B98B5B" roughness={0.72} />
        </mesh>
        <mesh position={[0.06, 0.58, -0.03]} rotation={[-0.12, 0, -0.15]} castShadow>
          <cylinderGeometry args={[0.02, 0.016, 0.5, 10]} />
          <meshStandardMaterial color="#A87A4D" roughness={0.72} />
        </mesh>
      </group>

      {/* 5. FOODS & VEGETABLES */}
      {/* Sculpted Lathed Ceramic Produce Bowl */}
      <group position={[0.85, 0, -1.42]}>
        <mesh geometry={bowlGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#EFECE6" roughness={0.2} clearcoat={0.9} />
        </mesh>
        <mesh position={[-0.16, 0.18, 0.08]} castShadow>
          <sphereGeometry args={[0.12, 20, 20]} />
          <meshPhysicalMaterial color="#D93B2B" roughness={0.18} clearcoat={0.9} />
        </mesh>
        <mesh position={[0.04, 0.21, -0.08]} castShadow>
          <sphereGeometry args={[0.13, 20, 20]} />
          <meshPhysicalMaterial color="#CC3324" roughness={0.18} clearcoat={0.9} />
        </mesh>
        <mesh position={[0.19, 0.18, 0.12]} scale={[1.25, 0.9, 0.9]} rotation={[0, 0.5, 0.2]} castShadow>
          <sphereGeometry args={[0.1, 18, 18]} />
          <meshPhysicalMaterial color="#F2CE3A" roughness={0.3} clearcoat={0.55} />
        </mesh>
        <mesh position={[-0.02, 0.17, 0.2]} castShadow>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshPhysicalMaterial color="#5DA34A" roughness={0.3} clearcoat={0.55} />
        </mesh>
        <group position={[-0.12, 0.24, -0.14]} rotation={[0.45, 0.2, -0.55]}>
          <mesh castShadow>
            <coneGeometry args={[0.055, 0.38, 12]} />
            <meshStandardMaterial color="#EB7A28" roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.22, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.06, 0.16, 6]} />
            <meshStandardMaterial color="#4D7C46" roughness={0.7} />
          </mesh>
        </group>
      </group>

      {/* RoundedBox Wooden Cutting Board with Baguette, Halved Avocado, Red Bell Pepper */}
      <group position={[-1.78, 0.025, -0.78]} rotation={[0, 0.28, 0]}>
        <RoundedBox args={[1.18, 0.05, 0.72]} radius={0.02} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color="#B98D60" roughness={0.62} />
        </RoundedBox>
        <mesh position={[-0.12, 0.09, -0.16]} rotation={[0, 0.15, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.078, 0.62, 10, 18]} />
          <meshStandardMaterial color="#C88B4B" roughness={0.82} />
        </mesh>
        <group position={[0.25, 0.065, 0.12]} rotation={[0, -0.3, 0]}>
          <mesh scale={[1.25, 0.55, 0.92]} castShadow>
            <sphereGeometry args={[0.12, 18, 18]} />
            <meshStandardMaterial color="#96BA59" roughness={0.45} />
          </mesh>
          <mesh position={[0.02, 0.045, 0]} castShadow>
            <sphereGeometry args={[0.058, 16, 16]} />
            <meshPhysicalMaterial color="#6B3E26" roughness={0.18} clearcoat={0.85} />
          </mesh>
        </group>
        <mesh position={[-0.32, 0.14, 0.15]} scale={[1.05, 0.95, 1.0]} castShadow>
          <sphereGeometry args={[0.12, 18, 18]} />
          <meshPhysicalMaterial color="#D62D27" roughness={0.18} clearcoat={0.95} />
        </mesh>
        <mesh position={[-0.32, 0.25, 0.15]} rotation={[0, 0, 0.2]}>
          <cylinderGeometry args={[0.015, 0.02, 0.06, 8]} />
          <meshStandardMaterial color="#4A7A3C" roughness={0.7} />
        </mesh>
      </group>

      {/* Sculpted Lathed Terracotta Herb Pot with Gentle Breeze Sway */}
      <group position={[-2.68, 0, -0.18]}>
        <mesh geometry={potGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#C96A50" roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 20]} />
          <meshStandardMaterial color="#4A3728" roughness={0.95} />
        </mesh>
        <group ref={herbsRef} position={[0, 0.38, 0]}>
          {[
            [0, 0.16, 0, 0.15, 0],
            [-0.08, 0.12, 0.06, -0.35, 0.4],
            [0.09, 0.13, -0.05, 0.3, -0.35],
            [0.05, 0.1, 0.09, 0.4, 0.25],
            [-0.07, 0.11, -0.08, -0.25, -0.3],
            [0.02, 0.19, -0.02, -0.1, 0.2],
          ].map(([x, y, z, rx, rz], idx) => (
            <mesh key={idx} position={[x, y, z]} rotation={[rx, idx * 1.1, rz]} castShadow>
              <coneGeometry args={[0.078, 0.25, 6]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#4D7C46' : '#65965C'} roughness={0.72} />
            </mesh>
          ))}
        </group>
      </group>

      {/* RoundedBox Folded Sage-Green Cloth Towel */}
      <RoundedBox args={[0.74, 0.045, 0.5]} radius={0.018} smoothness={3} position={[-2.0, 0.022, 0.65]} rotation={[0, 0.22, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#8FA89B" roughness={0.92} />
      </RoundedBox>
        </group>
      )}
    </group>
  );
}
