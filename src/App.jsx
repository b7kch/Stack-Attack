import React, { useState, useCallback, useMemo } from 'react';
import {
  Layers,
  Plus,
  Minus,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertCircle,
  Clock,
  Eye,
  Shuffle,
  Focus,
  SlidersHorizontal,
  Copy,
  Check,
} from 'lucide-react';
import PlateStage3D from './components/PlateStage3D';
import {
  PLATE_TYPES,
  PLATE_TYPE_LIST,
  DEFAULT_TRIVET_HEIGHT,
  pickRandomGlaze,
  recomputeStackPositions,
} from './utils/plateProfiles';
import { playPushClink, playPopShatter, playPopWhoosh } from './utils/sound';

function getTimeString() {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function PlateProfileIcon({ typeId, active }) {
  const stroke = active ? '#FFFFFF' : '#78716C';
  const paths = {
    dinner: 'M2 10 L5 13 H19 L22 10',
    soup: 'M4 5 Q5 14 12 14 Q19 14 20 5',
    dessert: 'M4 11 L6.5 13 H17.5 L20 11',
    salad: 'M3 9 L6 13 H18 L21 9',
    pasta: 'M2 7 Q4.5 14 12 14 Q19.5 14 22 7',
  };
  return (
    <svg viewBox="0 0 24 18" className="w-4 h-3 shrink-0" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[typeId] || paths.dinner} />
    </svg>
  );
}

function buildInitialStack() {
  const base = [
    { id: 1, typeId: 'dinner', label: 'Dinner Plate', color: '#D95B43' },
    { id: 2, typeId: 'pasta', label: 'Pasta Bowl', color: '#EFE8DA' },
    { id: 3, typeId: 'salad', label: 'Salad Plate', color: '#76937E' },
  ];
  return recomputeStackPositions(base, DEFAULT_TRIVET_HEIGHT);
}

export default function App() {
  const [stack, setStack] = useState(buildInitialStack);
  const [stackLimit, setStackLimit] = useState(8);
  const [selectedType, setSelectedType] = useState('dinner');
  const [poppedPlates, setPoppedPlates] = useState([]);
  const [labelInput, setLabelInput] = useState('');
  const [nextId, setNextId] = useState(4);
  const [muted, setMuted] = useState(false);
  const [overflowToast, setOverflowToast] = useState(false);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [autoFrame, setAutoFrame] = useState(true);
  const [viewCommand, setViewCommand] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [peekingTop, setPeekingTop] = useState(false);
  const [impactSignal, setImpactSignal] = useState(0);
  const [stackAnchor, setStackAnchor] = useState({ x: -4.65, y: 0, z: 0.35 });
  const [alignOpen, setAlignOpen] = useState(
    () => typeof window !== 'undefined' && window.location.search.includes('debug=1')
  );
  const [copiedTransform, setCopiedTransform] = useState(false);
  const [fbxStatus, setFbxStatus] = useState({ state: 'loading', message: 'Loading FBX...' });
  const [fbxConfig, setFbxConfig] = useState({
    showFbx: true,
    showProceduralCounter: false,
    showDebugHelpers: false,
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    rotationY: 0,
  });

  const handleSurfaceDetected = useCallback((anchor) => {
    setStackAnchor((prev) => {
      if (Math.abs(prev.y - anchor.y) < 0.004 && prev.x === anchor.x && prev.z === anchor.z) {
        return prev;
      }
      return anchor;
    });
    setStack((prev) => recomputeStackPositions(prev, anchor.y + DEFAULT_TRIVET_HEIGHT));
  }, []);

  const handleCopyTransform = useCallback(() => {
    const payload = JSON.stringify(
      {
        scale: Number(fbxConfig.scale.toFixed(3)),
        position: [
          Number(fbxConfig.offsetX.toFixed(2)),
          Number(fbxConfig.offsetY.toFixed(2)),
          Number(fbxConfig.offsetZ.toFixed(2)),
        ],
        rotationY: fbxConfig.rotationY,
        showProceduralCounter: fbxConfig.showProceduralCounter,
      },
      null,
      2
    );
    navigator.clipboard?.writeText(payload).catch(() => {});
    setCopiedTransform(true);
    setTimeout(() => setCopiedTransform(false), 1800);
  }, [fbxConfig]);

  const [narration, setNarration] = useState(
    'Initialized with 3 stoneware plates. Only the TOP plate (Index 2) is accessible.'
  );
  const [lastActionPulse, setLastActionPulse] = useState(null);
  const [operationLog, setOperationLog] = useState([
    { id: 'init-3', type: 'PUSH', label: 'Salad Plate', color: '#76937E', time: getTimeString() },
    { id: 'init-2', type: 'PUSH', label: 'Pasta Bowl', color: '#EFE8DA', time: getTimeString() },
    { id: 'init-1', type: 'PUSH', label: 'Dinner Plate', color: '#D95B43', time: getTimeString() },
  ]);

  const topPlate = stack.length > 0 ? stack[stack.length - 1] : null;
  const minAllowedLimit = Math.max(3, stack.length);

  const stackStatus = useMemo(() => {
    if (stack.length === 0) return { label: 'EMPTY / Underflow', tone: 'bg-amber-100 text-amber-800 border-amber-200' };
    if (stack.length >= stackLimit) return { label: 'FULL / Overflow', tone: 'bg-rose-100 text-rose-800 border-rose-200' };
    return { label: 'ACTIVE', tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }, [stack.length, stackLimit]);

  const handlePush = useCallback(
    (forcedTypeId) => {
      if (stack.length >= stackLimit) {
        setOverflowToast(true);
        setNarration(`Overflow blocked! Stack is at limit ${stackLimit} / ${stackLimit}. Pop a plate first.`);
        setTimeout(() => setOverflowToast(false), 2400);
        return;
      }

      const rawType = forcedTypeId || selectedType;
      const typeId =
        rawType === 'random'
          ? PLATE_TYPE_LIST[Math.floor(Math.random() * PLATE_TYPE_LIST.length)].id
          : rawType;
      const profile = PLATE_TYPES[typeId] || PLATE_TYPES.dinner;
      const prevColor = stack.length > 0 ? stack[stack.length - 1].color : null;
      const color = pickRandomGlaze(prevColor);
      const finalLabel = labelInput.trim() || `${profile.label} #${nextId}`;

      const newPlate = { id: nextId, typeId, label: finalLabel, color };
      const updated = recomputeStackPositions([...stack, newPlate], stackAnchor.y + DEFAULT_TRIVET_HEIGHT);

      setStack(updated);
      setNextId((n) => n + 1);
      setLabelInput('');
      setHighlightedId(newPlate.id);
      setTimeout(() => setHighlightedId((curr) => (curr === newPlate.id ? null : curr)), 1200);

      setImpactSignal((n) => n + 1);
      setLastActionPulse({ type: 'PUSH', ts: Date.now() });
      setNarration(
        `Pushed "${finalLabel}" → Index ${updated.length - 1} (new TOP). Earlier plates are locked underneath.`
      );
      setOperationLog((prev) => [
        { id: `push-${Date.now()}-${nextId}`, type: 'PUSH', label: finalLabel, color, time: getTimeString() },
        ...prev,
      ]);
      playPushClink(muted);
    },
    [stack, stackLimit, selectedType, labelInput, nextId, muted, stackAnchor.y]
  );

  const handlePop = useCallback(() => {
    if (stack.length === 0) return;
    const removedIndex = stack.length - 1;
    const removed = stack[removedIndex];
    const popId = `pop-${Date.now()}-${removed.id}`;
    const remaining = stack.slice(0, -1);

    setStack(remaining);
    setLastActionPulse({ type: 'POP', ts: Date.now() });
    playPopWhoosh(muted);
    setPoppedPlates((prev) => [
      ...prev,
      {
        popId,
        typeId: removed.typeId,
        color: removed.color,
        startY: removed.restingY,
      },
    ]);

    const nextTop = remaining.length > 0 ? remaining[remaining.length - 1] : null;
    setNarration(
      nextTop
        ? `Popped "${removed.label}" from Index ${removedIndex} (Last-In, First-Out). Index ${remaining.length - 1} ("${nextTop.label}") is now exposed.`
        : `Popped "${removed.label}" from Index 0. The stack is now EMPTY.`
    );
    setOperationLog((prev) => [
      { id: popId, type: 'POP', label: removed.label, color: removed.color, time: getTimeString() },
      ...prev,
    ]);
    if (highlightedId === removed.id) setHighlightedId(null);
  }, [stack, highlightedId, muted]);

  const handlePeekTop = useCallback(() => {
    if (!topPlate) return;
    setPeekingTop(true);
    setHighlightedId(topPlate.id);
    setNarration(
      `Peeking at TOP: "${topPlate.label}" (Index ${stack.length - 1}) without removing it from the stack.`
    );
    playPushClink(muted);
    setTimeout(() => {
      setPeekingTop(false);
    }, 1100);
  }, [topPlate, stack.length, muted]);

  const handlePopComplete = useCallback((popId) => {
    setPoppedPlates((prev) => prev.filter((p) => p.popId !== popId));
  }, []);

  const handleShatter = useCallback(() => {
    setShakeTrigger((t) => t + 1);
    playPopShatter(muted);
  }, [muted]);

  const handleSlotClick = (plate, index) => {
    setHighlightedId(plate.id);
    const blockedBy = stack.length - 1 - index;
    if (blockedBy === 0) {
      setNarration(`Index ${index} ("${plate.label}") is Accessible — it is the TOP plate.`);
    } else {
      setNarration(
        `Index ${index} ("${plate.label}") is Blocked by ${blockedBy} plate${blockedBy > 1 ? 's' : ''} above it. Pop them first to reach it.`
      );
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden ambient-canvas text-[#1C1917] flex flex-col">
      {/* 1. Top Header Bar */}
      <header className="shrink-0 h-14 px-5 border-b border-[#E8E2D9] bg-[#FFFFFF]/80 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl btn-ceramic-push text-white flex items-center justify-center">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <span className="text-base font-bold tracking-tight text-[#1C1917]">
            Stack Attack <span className="font-normal text-[#78716C]">— LIFO Visualizer</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Header status pill with embedded capacity thermometer */}
          <div
            aria-live="polite"
            className="relative overflow-hidden px-3.5 py-1.5 rounded-full bg-white/80 border border-[#E8E2D9] shadow-sm text-xs font-semibold text-[#1C1917] flex items-center gap-2 tabular-nums"
          >
            <span className="w-2 h-2 rounded-full bg-[#E05A47]" />
            <span>
              Size: {stack.length} / {stackLimit} | Top:{' '}
              <span className="text-[#E05A47]">{topPlate ? topPlate.label : 'None'}</span>
            </span>
            <div className="absolute left-0 bottom-0 h-[2.5px] w-full bg-[#E8E2D9]/60">
              <div
                className="h-full transition-[width,background-color] duration-300 ease-spring"
                style={{
                  width: `${Math.min(100, (stack.length / stackLimit) * 100)}%`,
                  background:
                    stack.length / stackLimit >= 0.9
                      ? '#E05A47'
                      : stack.length / stackLimit >= 0.6
                      ? 'linear-gradient(90deg, #6F8773, #D1A14B)'
                      : '#6F8773',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E8E2D9] bg-white/85 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A47]"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#78716C]" strokeWidth={1.75} />
            ) : (
              <Volume2 className="w-4 h-4 text-[#1C1917]" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </header>

      {/* Main 2-Column Split */}
      <main className="flex-1 min-h-0 p-3.5 lg:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4">
        {/* 2. Left Control Panel */}
        <aside className="lg:col-span-4 min-h-0 flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-0.5">
          {/* Card 1: Controls + Plate Types + Variable Stack Limit */}
          <section className="shrink-0 bento-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="plate-label-input" className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                Plate Label & Type
              </label>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${stackStatus.tone}`}>
                {stackStatus.label}
              </span>
            </div>

            <input
              id="plate-label-input"
              type="text"
              maxLength={28}
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handlePush();
                }
              }}
              placeholder="Custom label (optional)"
              className="w-full min-h-[38px] px-3.5 rounded-xl border border-[#E7E5E4] bg-[#F8F7F4] text-[#1C1917] placeholder:text-[#78716C] text-xs focus:outline-none focus:ring-2 focus:ring-[#E05A47] focus:bg-[#FFFFFF] transition-all duration-200"
            />

            {/* 5 Plate Type Chips with SVG side-profile silhouettes + Random */}
            <div className="flex flex-wrap gap-1.5">
              {PLATE_TYPE_LIST.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedType(t.id)}
                  className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all duration-300 ease-spring hover:-translate-y-[1px] hover:scale-[1.02] active:scale-[0.95] ${
                    selectedType === t.id
                      ? 'bg-[#E05A47] border-[#E05A47] text-white shadow-sm'
                      : 'bg-[#F8F6F2] border-[#E8E2D9] text-[#1C1917] hover:border-[#E05A47] hover:bg-[#E05A47]/5'
                  }`}
                >
                  <PlateProfileIcon typeId={t.id} active={selectedType === t.id} />
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedType('random')}
                className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-300 ease-spring hover:-translate-y-[1px] active:scale-[0.95] ${
                  selectedType === 'random'
                    ? 'bg-[#1C1917] border-[#1C1917] text-white shadow-sm'
                    : 'bg-[#F8F7F4] border-[#E7E5E4] text-[#1C1917] hover:border-[#1C1917]'
                }`}
              >
                <Shuffle className="w-3 h-3" strokeWidth={2} />
                Random Type
              </button>
            </div>

            {/* Smooth Animated Variable Stack Limit (3 - 15) */}
            <div className="pt-1.5 border-t border-[#E7E5E4]/80 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1C1917]">Stack Limit</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={stackLimit <= minAllowedLimit}
                    onClick={() => setStackLimit((l) => Math.max(minAllowedLimit, l - 1))}
                    aria-label="Decrease stack limit"
                    className="w-6 h-6 rounded-md border border-[#E7E5E4] bg-[#F8F7F4] hover:bg-[#E7E5E4]/70 active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center font-bold transition-all duration-200 ease-spring"
                  >
                    −
                  </button>
                  <span
                    key={stackLimit}
                    className="min-w-[26px] text-center font-bold tabular-nums inline-block animate-bump"
                  >
                    {stackLimit}
                  </span>
                  <button
                    type="button"
                    disabled={stackLimit >= 15}
                    onClick={() => setStackLimit((l) => Math.min(15, l + 1))}
                    aria-label="Increase stack limit"
                    className="w-6 h-6 rounded-md border border-[#E7E5E4] bg-[#F8F7F4] hover:bg-[#E7E5E4]/70 active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center font-bold transition-all duration-200 ease-spring"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Custom smooth-sliding progress track & thumb */}
              <div className="relative h-6 flex items-center group">
                <div className="w-full h-2 rounded-full bg-[#E7E5E4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E05A47] transition-[width] duration-300 ease-spring"
                    style={{ width: `${((stackLimit - 3) / 12) * 100}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#E05A47] border-2 border-white shadow-md transition-[left,transform] duration-300 ease-spring group-hover:scale-115 group-active:scale-95"
                  style={{ left: `${((stackLimit - 3) / 12) * 100}%` }}
                />
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={stackLimit}
                  aria-label="Stack Limit"
                  onChange={(e) => setStackLimit(Math.max(minAllowedLimit, Number(e.target.value)))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              {stack.length > 3 && stackLimit === stack.length && (
                <p className="text-[10px] text-amber-700 font-medium animate-slide-in">
                  Pop plates to lower limit below {stack.length}.
                </p>
              )}
            </div>

            {/* PUSH (+) & POP (−) */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => handlePush()}
                className="min-h-[42px] px-3 rounded-xl btn-ceramic-push hover:-translate-y-[1px] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all duration-300 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E05A47]"
              >
                <Plus className="w-4 h-4" strokeWidth={2.25} />
                <span>PUSH (+)</span>
              </button>

              <button
                type="button"
                onClick={handlePop}
                disabled={stack.length === 0}
                className="min-h-[42px] px-3 rounded-xl btn-ceramic-pop hover:-translate-y-[1px] disabled:bg-[#E8E2D9] disabled:text-[#78716C] disabled:hover:translate-y-0 disabled:shadow-none disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all duration-300 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]"
              >
                <Minus className="w-4 h-4" strokeWidth={2.25} />
                <span>POP (−)</span>
              </button>
            </div>
          </section>

          {/* Card 2: Interactive "How LIFO Works" Module */}
          <section className="shrink-0 bento-card p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                  How LIFO Works
                </h2>
                <div className="inline-flex items-center rounded-full border border-[#E8E2D9] bg-[#F8F6F2] text-[10px] font-bold overflow-hidden">
                  <span
                    className={`px-1.5 py-0.5 transition-colors duration-200 ${
                      lastActionPulse?.type === 'PUSH' ? 'bg-[#E05A47] text-white' : 'text-[#78716C]'
                    }`}
                  >
                    PUSH ↓
                  </span>
                  <span
                    className={`px-1.5 py-0.5 border-l border-[#E8E2D9] transition-colors duration-200 ${
                      lastActionPulse?.type === 'POP' ? 'bg-[#1C1917] text-white' : 'text-[#78716C]'
                    }`}
                  >
                    POP ↑
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={!topPlate}
                onClick={handlePeekTop}
                className="px-2.5 py-1 rounded-full bg-[#F8F7F4] border border-[#E7E5E4] hover:border-[#E05A47] hover:text-[#E05A47] disabled:opacity-40 text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-150"
              >
                <Eye className="w-3 h-3" strokeWidth={2} />
                Peek TOP
              </button>
            </div>

            {/* Live Action Narration */}
            <p
              key={narration}
              className="text-xs text-[#1C1917] leading-relaxed bg-[#F8F7F4] border border-[#E7E5E4] rounded-xl px-3 py-2 animate-slide-in"
            >
              {narration}
            </p>

            {/* Interactive Mini Stack Ladder */}
            <div className="max-h-[140px] overflow-y-auto custom-scrollbar flex flex-col-reverse gap-1 pr-1">
              {Array.from({ length: stackLimit }).map((_, idx) => {
                const plate = stack[idx];
                const isTop = plate && idx === stack.length - 1;
                if (!plate) {
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-2.5 py-1 rounded-lg border border-dashed border-[#E7E5E4] text-[10px] text-[#A8A29E]"
                    >
                      <span>[{idx}]</span>
                      <span>empty slot</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={plate.id}
                    type="button"
                    onClick={() => handleSlotClick(plate, idx)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] animate-slide-in transition-all duration-300 ease-spring ${
                      highlightedId === plate.id
                        ? 'border-[#E05A47] bg-[#E05A47]/10 scale-[1.01]'
                        : 'border-[#E7E5E4] bg-[#FFFFFF] hover:bg-[#F8F7F4]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-[#78716C]">[{idx}]</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: plate.color }}
                      />
                      <span className="font-semibold text-[#1C1917] truncate">{plate.label}</span>
                    </div>
                    {isTop && (
                      <span className="px-1.5 py-0.5 rounded bg-[#E05A47] text-white text-[9px] font-bold animate-pulse shrink-0">
                        TOP
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: Operation Log Timeline */}
          <section className="flex-1 min-h-[120px] bento-card p-4 flex flex-col">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
                Operation Log
              </h2>
              <span className="text-[11px] font-medium text-[#78716C] tabular-nums">
                {operationLog.length} events
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 relative">
              <div className="relative pl-4 space-y-1.5 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-[#E8E2D9]">
                {operationLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F8F6F2] border border-[#E8E2D9]/80 text-[11px] animate-slide-in transition-all duration-200"
                  >
                    <span
                      className="absolute -left-[15px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm"
                      style={{ backgroundColor: entry.color || (entry.type === 'PUSH' ? '#E05A47' : '#1C1917') }}
                    />
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          entry.type === 'PUSH'
                            ? 'bg-[#E05A47]/15 text-[#C94835]'
                            : 'bg-[#1C1917]/10 text-[#1C1917]'
                        }`}
                      >
                        {entry.type}
                      </span>
                      <span className="font-medium text-[#1C1917] truncate">{entry.label}</span>
                    </div>
                    <span className="text-[#78716C] flex items-center gap-1 shrink-0 tabular-nums">
                      <Clock className="w-3 h-3" strokeWidth={1.75} />
                      {entry.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </aside>

        {/* 3. Right Visual Stage */}
        <section
          aria-label="3D Interactive Plate Stack Stage"
          className="lg:col-span-8 min-h-0 relative rounded-3xl border border-[#E7E5E4] bg-gradient-to-b from-[#FFF9F2] to-[#F5EFE6] overflow-hidden shadow-sm"
        >
          <PlateStage3D
            stack={stack}
            stackLimit={stackLimit}
            poppedPlates={poppedPlates}
            onPopComplete={handlePopComplete}
            onShatter={handleShatter}
            shakeTrigger={shakeTrigger}
            autoFrame={autoFrame}
            onUserCameraInteract={() => setAutoFrame(false)}
            viewCommand={viewCommand}
            highlightedId={highlightedId}
            peekingTop={peekingTop}
            impactSignal={impactSignal}
            fbxConfig={fbxConfig}
            onFbxStatusChange={setFbxStatus}
            stackAnchor={stackAnchor}
            onSurfaceDetected={handleSurfaceDetected}
          />

          {/* Temporary Collapsible "Align Kitchen" Popover (compact status inside) */}
          <div className="absolute top-16 right-4 z-20 flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setAlignOpen((o) => !o)}
              className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-sm backdrop-blur-md transition-all duration-150 ${
                alignOpen
                  ? 'bg-[#1C1917] border-[#1C1917] text-white'
                  : 'bg-[#FFFFFF]/88 border-[#E7E5E4] text-[#1C1917] hover:bg-[#FFFFFF]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              Align Kitchen
              {fbxStatus.state === 'loaded' && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title={fbxStatus.message} />
              )}
              {fbxStatus.state === 'error' && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title={fbxStatus.message} />
              )}
            </button>

            {alignOpen && (
              <div className="w-64 bg-[#FFFFFF]/94 backdrop-blur-md border border-[#E7E5E4] rounded-2xl p-3.5 shadow-xl text-xs flex flex-col gap-2.5 animate-pop-in origin-top-right">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#1C1917]">FBX Kitchen Align</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      fbxStatus.state === 'loaded'
                        ? 'bg-emerald-100 text-emerald-800'
                        : fbxStatus.state === 'error'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                    title={fbxStatus.message}
                  >
                    {fbxStatus.message}
                  </span>
                </div>

                {/* Toggles */}
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[#1C1917] font-medium">Show FBX Kitchen</span>
                  <input
                    type="checkbox"
                    checked={fbxConfig.showFbx}
                    onChange={(e) => setFbxConfig((c) => ({ ...c, showFbx: e.target.checked }))}
                    className="accent-[#E05A47] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[#1C1917] font-medium">Show Procedural Counter</span>
                  <input
                    type="checkbox"
                    checked={fbxConfig.showProceduralCounter}
                    onChange={(e) =>
                      setFbxConfig((c) => ({ ...c, showProceduralCounter: e.target.checked }))
                    }
                    className="accent-[#E05A47] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[#1C1917] font-medium">Show Bounds / Axes</span>
                  <input
                    type="checkbox"
                    checked={fbxConfig.showDebugHelpers}
                    onChange={(e) =>
                      setFbxConfig((c) => ({ ...c, showDebugHelpers: e.target.checked }))
                    }
                    className="accent-[#E05A47] w-4 h-4"
                  />
                </label>

                <div className="border-t border-[#E7E5E4] pt-2 space-y-2">
                  {[
                    { key: 'scale', label: 'Scale', min: 0.2, max: 3.0, step: 0.02, suffix: '×' },
                    { key: 'offsetX', label: 'Offset X', min: -8, max: 8, step: 0.1, suffix: '' },
                    { key: 'offsetY', label: 'Offset Y', min: -4, max: 4, step: 0.05, suffix: '' },
                    { key: 'offsetZ', label: 'Offset Z', min: -8, max: 8, step: 0.1, suffix: '' },
                    { key: 'rotationY', label: 'Rotate Y', min: -180, max: 180, step: 1, suffix: '°' },
                  ].map((ctrl) => (
                    <div key={ctrl.key} className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[#78716C] font-semibold">{ctrl.label}</span>
                        <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                          {ctrl.key === 'rotationY'
                            ? fbxConfig[ctrl.key]
                            : fbxConfig[ctrl.key].toFixed(2)}
                          {ctrl.suffix}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={fbxConfig[ctrl.key]}
                        onChange={(e) =>
                          setFbxConfig((c) => ({ ...c, [ctrl.key]: Number(e.target.value) }))
                        }
                        className="w-full accent-[#E05A47] h-1.5 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleCopyTransform}
                  className="mt-1 w-full min-h-[34px] rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedTransform ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.25} />
                      Copied Transform!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Copy Transform
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Compact Frosted-Glass View Toolbar (unclipped at 1280x720 & 1440x900) */}
          <div className="absolute top-3 right-3 max-w-[calc(100%-1.5rem)] overflow-x-auto flex flex-nowrap items-center gap-0.5 bg-white/75 backdrop-blur-md border border-white/60 rounded-full px-1 py-0.5 shadow-sm z-20">
            {['front', 'side', 'top'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setViewCommand({ type: v, ts: Date.now() })}
                className="px-2 py-1 rounded-full text-[11px] font-semibold capitalize text-[#1C1917] hover:bg-white/80 transition-colors"
              >
                {v}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAutoFrame((a) => !a)}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                autoFrame ? 'bg-[#E05A47] text-white' : 'text-[#1C1917] hover:bg-white/80'
              }`}
              title="Toggle Auto-Frame"
            >
              <Focus className="w-3 h-3" strokeWidth={2} />
              Auto
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoFrame(true);
                setViewCommand({ type: 'reset', ts: Date.now() });
              }}
              aria-label="Reset 3D camera view"
              title="Reset View"
              className="w-6 h-6 rounded-full hover:bg-white/80 text-[#1C1917] flex items-center justify-center transition-colors"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
            </button>
          </div>

          {/* Stack Overflow Toast */}
          {overflowToast && (
            <div
              role="alert"
              className="absolute top-14 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#1C1917]/90 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-pop-in z-30"
            >
              <AlertCircle className="w-4 h-4 text-[#E05A47]" strokeWidth={2} />
              <span>Stack Overflow — Limit of {stackLimit} reached</span>
            </div>
          )}

          {/* Frosted-Glass Empty State Card with Dashed Plate SVG */}
          {stack.length === 0 && (
            <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 animate-pop-in">
              <div className="bg-white/78 backdrop-blur-md border border-white/70 rounded-2xl px-5 py-3.5 shadow-md flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-white to-[#F7EFE6] border border-[#E8E2D9] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 28 28" className="w-6 h-6" fill="none" stroke="#E05A47" strokeWidth="1.75" strokeDasharray="3 2.5">
                    <ellipse cx="14" cy="14" rx="10" ry="6" />
                    <ellipse cx="14" cy="14" rx="5.5" ry="2.8" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1C1917]">Stack is empty</p>
                  <p className="text-xs text-[#78716C] mt-0.5">Click Push to add your first plate</p>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Frosted Controls Hint Pill */}
          <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20">
            <div className="px-3.5 py-1.5 rounded-full bg-white/75 backdrop-blur-md border border-white/60 text-[11px] font-semibold text-[#1C1917] shadow-sm whitespace-nowrap">
              Left-drag: Orbit • Right-drag / Shift+drag: Pan • Scroll: Zoom
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
