import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Gauge,
  Grid,
  Keyboard,
  MousePointerClick,
  RotateCcw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_PROFILE_NAME,
  HudElementState,
  INITIAL_HUD_ELEMENTS,
  INITIAL_MODULES,
  ModuleCategory,
  SkyModuleDef,
} from '../data/skyClientData';

type ScreenMode = 'hud_editor' | 'mods_menu';
type TopTab = 'MODS' | 'SETTINGS';
type FilterTab = 'ALL' | 'NEW' | 'HUD' | 'PVP' | 'VISUALS' | 'PERF' | 'GENERAL';
type ResizeHandle = 'nw' | 'ne' | 'se' | 'sw' | 'e' | 's';

const TEXT_SWATCHES = ['#E2E8F0', '#FFFFFF', '#38BDF8', '#7DD3FC', '#22D3EE', '#34D399', '#FBBF24', '#F43F5E', '#A78BFA'];
const BG_SWATCHES = ['#0B0F17', '#000000', '#0F172A', '#1E293B', '#0C2238', '#1A1026', '#08241C', '#280E16'];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 6 ? clean : '0B0F17', 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatDomKeyLabel(e: KeyboardEvent): string {
  switch (e.code) {
    case 'ShiftRight':
      return 'RSHIFT';
    case 'ShiftLeft':
      return 'LSHIFT';
    case 'ControlRight':
      return 'RCTRL';
    case 'ControlLeft':
      return 'LCTRL';
    case 'AltRight':
      return 'RALT';
    case 'AltLeft':
      return 'LALT';
    case 'Space':
      return 'SPACE';
    case 'CapsLock':
      return 'CAPS';
    case 'Tab':
      return 'TAB';
    case 'Enter':
    case 'NumpadEnter':
      return 'ENTER';
    default: {
      if (e.code.startsWith('Key')) return e.code.slice(3).toUpperCase();
      if (e.code.startsWith('Digit')) return e.code.slice(5);
      const raw = e.key.toUpperCase();
      return raw.length > 10 ? raw.slice(0, 10) : raw;
    }
  }
}

function SkyCrestSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="14" fill="#0D0D11" stroke="#A1A1AA" strokeOpacity="0.6" strokeWidth="2.5" />
      <path d="M32 13L50 28.5L45 33.5L32 22L19 33.5L14 28.5L32 13Z" fill="#F4F4F5" />
      <path d="M32 26.5L47 39.5L42.5 43.5L32 34.5L21.5 43.5L17 39.5L32 26.5Z" fill="#A1A1AA" />
      <path d="M32 38L37.5 45L32 52L26.5 45L32 38Z" fill="#E4E4E7" />
    </svg>
  );
}

function ModuleIcon({ id, active }: { id: string; active: boolean }) {
  const cls = `w-4 h-4 shrink-0 transition-colors ${active ? 'text-slate-100' : 'text-slate-400'}`;
  switch (id) {
    case 'fps':
      return <Gauge className={cls} />;
    case 'cps':
    case 'keystrokes':
      return <MousePointerClick className={cls} />;
    case 'zoom':
      return <Search className={cls} />;
    case 'armor':
      return <Shield className={cls} />;
    case 'crosshair':
      return <Crosshair className={cls} />;
    case 'freelook':
      return <Eye className={cls} />;
    case 'screenshot':
      return <Camera className={cls} />;
    case 'performance_mode':
      return <Sparkles className={cls} />;
    default:
      return <SlidersHorizontal className={cls} />;
  }
}

export const SkyClientSimulator: React.FC = () => {
  const [screenMode, setScreenMode] = useState<ScreenMode>('hud_editor');
  const [topTab, setTopTab] = useState<TopTab>('MODS');
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [modules, setModules] = useState<SkyModuleDef[]>(INITIAL_MODULES);
  const [hudElements, setHudElements] = useState<HudElementState[]>(INITIAL_HUD_ELEMENTS);
  const [selectedHudId, setSelectedHudId] = useState<string | null>('fps');
  const [hoveredHudId, setHoveredHudId] = useState<string | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [activePresetName, setActivePresetName] = useState(DEFAULT_PROFILE_NAME);
  const [customProfiles, setCustomProfiles] = useState<
    Record<string, { modules: SkyModuleDef[]; hudElements: HudElementState[] }>
  >({});
  const [newProfileInput, setNewProfileInput] = useState('');
  const [creatingProfile, setCreatingProfile] = useState(false);

  // Unified settings target (can open directly from HUD element gear OR Mods menu)
  const [optionsModuleId, setOptionsModuleId] = useState<string | null>(null);
  const [optionsHudId, setOptionsHudId] = useState<string | null>(null);
  const [openedFromHudEditor, setOpenedFromHudEditor] = useState(false);
  const [listeningKeybind, setListeningKeybind] = useState<{ modId: string; optId: string } | null>(null);

  // Active snap guide lines while dragging
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);
  const [activeResizeId, setActiveResizeId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const resizingRef = useRef<{
    id: string;
    handle: ResizeHandle;
    startClientX: number;
    startClientY: number;
    startScaleX: number;
    startScaleY: number;
    startXPct: number;
    startYPct: number;
    baseWidthPx: number;
    baseHeightPx: number;
    stageW: number;
    stageH: number;
  } | null>(null);

  const enabledMap = useMemo(() => {
    const m = new Map<string, boolean>();
    modules.forEach((mod) => m.set(mod.id, mod.enabled));
    return m;
  }, [modules]);

  const optionsModule = useMemo(
    () => modules.find((m) => m.id === optionsModuleId) ?? null,
    [modules, optionsModuleId]
  );

  const optionsHud = useMemo(
    () => hudElements.find((h) => h.id === optionsHudId) ?? null,
    [hudElements, optionsHudId]
  );

  const menuKeyValue = useMemo(() => {
    const themeMod = modules.find((m) => m.id === 'client_theme');
    const opt = themeMod?.options.find((o) => o.id === 'menuKey');
    return opt ? String(opt.value) : 'RSHIFT';
  }, [modules]);

  useEffect(() => {
    if (!listeningKeybind) return;
    const target = listeningKeybind;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningKeybind(null);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        handleOptionChange(target.modId, target.optId, 'NONE');
        setListeningKeybind(null);
        return;
      }
      const label = formatDomKeyLabel(e);
      handleOptionChange(target.modId, target.optId, label);
      setListeningKeybind(null);
    };

    const onMouseDown = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 0) {
        setListeningKeybind(null);
        return;
      }
      handleOptionChange(target.modId, target.optId, `MOUSE ${e.button + 1}`);
      setListeningKeybind(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onMouseDown, true);
    };
  }, [listeningKeybind]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modules.filter((m) => {
      const catOk =
        filterTab === 'ALL'
          ? true
          : filterTab === 'NEW'
          ? Boolean(m.isNew)
          : m.category === (filterTab as ModuleCategory);
      if (!catOk) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    });
  }, [modules, filterTab, searchQuery]);

  const toggleModule = (id: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
    setHudElements((prev) =>
      prev.map((h) => {
        if (h.moduleId !== id) return h;
        const currentMod = modules.find((m) => m.id === id);
        return { ...h, visible: currentMod ? !currentMod.enabled : h.visible };
      })
    );
  };

  const loadProfile = (profileName: string) => {
    setActivePresetName(profileName);
    if (profileName === DEFAULT_PROFILE_NAME) {
      setModules(INITIAL_MODULES);
      setHudElements(INITIAL_HUD_ELEMENTS);
      return;
    }
    const saved = customProfiles[profileName];
    if (saved) {
      setModules(saved.modules);
      setHudElements(saved.hudElements);
    }
  };

  const updateHud = (id: string, patch: Partial<HudElementState>) => {
    setHudElements((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  };

  const resetAllHud = () => {
    setHudElements(INITIAL_HUD_ELEMENTS);
  };

  const openDirectHudSettings = (el: HudElementState) => {
    setListeningKeybind(null);
    setOptionsHudId(el.id);
    setOptionsModuleId(el.moduleId);
    setOpenedFromHudEditor(true);
    setScreenMode('mods_menu');
  };

  const openModuleSettings = (mod: SkyModuleDef) => {
    setListeningKeybind(null);
    setOptionsModuleId(mod.id);
    const linkedHud = hudElements.find((h) => h.moduleId === mod.id);
    setOptionsHudId(linkedHud ? linkedHud.id : null);
    setOpenedFromHudEditor(false);
    setScreenMode('mods_menu');
  };

  const handleOptionChange = (modId: string, optId: string, val: boolean | number | string) => {
    setModules((prev) =>
      prev.map((m) => {
        if (m.id !== modId) return m;
        return {
          ...m,
          options: m.options.map((o) => (o.id === optId ? { ...o, value: val } : o)),
        };
      })
    );
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();

    // 1. Direct Resize drag
    if (resizingRef.current) {
      const r = resizingRef.current;
      const dx = e.clientX - r.startClientX;
      const dy = e.clientY - r.startClientY;

      if (r.handle === 'e') {
        const newW = Math.max(r.baseWidthPx * 0.55, r.baseWidthPx * r.startScaleX + dx);
        const nextScaleX = Number(Math.max(0.55, Math.min(2.4, newW / r.baseWidthPx)).toFixed(2));
        updateHud(r.id, { scaleX: nextScaleX });
        return;
      }

      if (r.handle === 's') {
        const newH = Math.max(r.baseHeightPx * 0.55, r.baseHeightPx * r.startScaleY + dy);
        const nextScaleY = Number(Math.max(0.55, Math.min(2.4, newH / r.baseHeightPx)).toFixed(2));
        updateHud(r.id, { scaleY: nextScaleY });
        return;
      }

      // Corner proportional resize anchored at opposite corner
      const signedDx = r.handle === 'nw' || r.handle === 'sw' ? -dx : dx;
      const signedDy = r.handle === 'nw' || r.handle === 'ne' ? -dy : dy;
      const ratioW = (r.baseWidthPx * r.startScaleX + signedDx) / r.baseWidthPx;
      const ratioH = (r.baseHeightPx * r.startScaleY + signedDy) / r.baseHeightPx;
      const deltaW = Math.abs(ratioW - r.startScaleX);
      const deltaH = Math.abs(ratioH - r.startScaleY);
      const nextScale = Number(
        Math.max(0.55, Math.min(2.4, deltaW >= deltaH ? ratioW : ratioH)).toFixed(2)
      );

      let nextXPct = r.startXPct;
      let nextYPct = r.startYPct;

      if (r.handle === 'nw' || r.handle === 'sw') {
        const oldW = r.baseWidthPx * r.startScaleX;
        const newW = r.baseWidthPx * nextScale;
        const deltaXPx = oldW - newW;
        nextXPct = Math.max(0, Math.min(92, r.startXPct + (deltaXPx / r.stageW) * 100));
      }
      if (r.handle === 'nw' || r.handle === 'ne') {
        const oldH = r.baseHeightPx * r.startScaleY;
        const newH = r.baseHeightPx * nextScale;
        const deltaYPx = oldH - newH;
        nextYPct = Math.max(0, Math.min(92, r.startYPct + (deltaYPx / r.stageH) * 100));
      }

      updateHud(r.id, {
        scaleX: nextScale,
        scaleY: nextScale,
        xPct: Number(nextXPct.toFixed(1)),
        yPct: Number(nextYPct.toFixed(1)),
      });
      return;
    }

    // 2. Direct Move drag with Grid + Center/Edge Snapping
    if (draggingRef.current) {
      let xPx = e.clientX - rect.left - draggingRef.current.offsetX;
      let yPx = e.clientY - rect.top - draggingRef.current.offsetY;

      if (snapToGrid) {
        xPx = Math.round(xPx / 12) * 12;
        yPx = Math.round(yPx / 12) * 12;
      }

      let xPct = Math.max(0, Math.min(89, (xPx / rect.width) * 100));
      let yPct = Math.max(0, Math.min(89, (yPx / rect.height) * 100));

      // Center & edge alignment snap guides
      let guideX: number | null = null;
      let guideY: number | null = null;
      if (Math.abs(xPct - 50) < 2) {
        xPct = 50;
        guideX = 50;
      } else if (xPct < 2.2) {
        xPct = 1.5;
        guideX = 1.5;
      }
      if (Math.abs(yPct - 50) < 2) {
        yPct = 50;
        guideY = 50;
      } else if (yPct < 2.5) {
        yPct = 2;
        guideY = 2;
      }

      setSnapGuideX(guideX);
      setSnapGuideY(guideY);
      updateHud(draggingRef.current.id, { xPct: Number(xPct.toFixed(1)), yPct: Number(yPct.toFixed(1)) });
    }
  };

  const startResize = (
    e: React.PointerEvent<HTMLDivElement>,
    el: HudElementState,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const parentBox = e.currentTarget.parentElement;
    if (!parentBox || !stageRef.current) return;
    const rect = parentBox.getBoundingClientRect();
    const stageRect = stageRef.current.getBoundingClientRect();

    setSelectedHudId(el.id);
    setActiveResizeId(el.id);
    resizingRef.current = {
      id: el.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startScaleX: el.scaleX,
      startScaleY: el.scaleY,
      startXPct: el.xPct,
      startYPct: el.yPct,
      baseWidthPx: Math.max(24, rect.width / Math.max(0.5, el.scaleX)),
      baseHeightPx: Math.max(16, rect.height / Math.max(0.5, el.scaleY)),
      stageW: stageRect.width,
      stageH: stageRect.height,
    };
  };

  const endInteractions = () => {
    draggingRef.current = null;
    resizingRef.current = null;
    setActiveResizeId(null);
    setSnapGuideX(null);
    setSnapGuideY(null);
  };

  const exportConfigJson = () => {
    const payload = {
      activeProfile: activePresetName,
      modules: Object.fromEntries(
        modules.map((m) => [
          m.id,
          {
            enabled: m.enabled,
            settings: Object.fromEntries(m.options.map((o) => [o.id, o.value])),
          },
        ])
      ),
      hudElements: Object.fromEntries(
        hudElements.map((h) => [
          h.id,
          {
            anchorX: Number((h.xPct / 100).toFixed(3)),
            anchorY: Number((h.yPct / 100).toFixed(3)),
            scaleX: h.scaleX,
            scaleY: h.scaleY,
            textSize: h.textSize,
            opacity: h.opacity,
            showBackground: h.showBackground,
            backgroundColor: `#FF${h.bgColor.replace('#', '')}`,
            backgroundOpacity: h.bgOpacity,
            showBorder: h.showBorder,
            borderColor: `#FF${h.borderColor.replace('#', '')}`,
            cornerRadius: h.cornerRadius,
            textColor: `#FF${h.color.replace('#', '')}`,
            visible: h.visible,
            alignment: h.alignment,
            fontStyle: h.fontStyle,
          },
        ])
      ),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderHudPreviewContent = (el: HudElementState) => {
    const styleText: React.CSSProperties = {
      fontSize: `${Math.round(12 * el.textSize)}px`,
      textShadow: el.fontStyle === 'CLEAN' ? 'none' : '0 1px 2px rgba(0,0,0,0.85)',
    };
    switch (el.id) {
      case 'fps':
        return <span className="font-mono font-medium" style={styleText}>240 FPS</span>;
      case 'cps':
        return <span className="font-mono font-medium" style={styleText}>12 | 8 CPS</span>;
      case 'ping':
        return <span className="font-mono font-medium" style={styleText}>24 ms</span>;
      case 'coordinates':
        return (
          <div className="font-mono leading-tight" style={styleText}>
            <div>XYZ: 128 / 64 / -240 [N]</div>
            <div className="text-sky-300 text-[0.9em]">Nether: 16 / -30</div>
          </div>
        );
      case 'reach':
        return <span className="font-mono font-medium" style={styleText}>2.89 blocks</span>;
      case 'combo':
        return <span className="font-mono font-medium" style={styleText}>5 Hit Combo</span>;
      case 'compass':
        return (
          <div className="font-mono flex items-center gap-3 px-2" style={styleText}>
            <span className="text-slate-400">NW</span>
            <span className="text-sky-300 font-semibold">N</span>
            <span className="text-slate-400">NE</span>
          </div>
        );
      case 'potions':
        return (
          <div className="space-y-0.5 font-mono leading-tight" style={styleText}>
            <div className="text-sky-300">Speed II · 1:42</div>
            <div className="text-rose-400">Strength II · 1:15</div>
          </div>
        );
      case 'armor':
        return (
          <div className="space-y-0.5 font-mono leading-tight text-emerald-400" style={styleText}>
            <div>Helm 363</div>
            <div>Chest 528</div>
            <div>Legs 495</div>
            <div>Boots 429</div>
          </div>
        );
      case 'keystrokes':
        return (
          <div className="grid grid-cols-3 gap-0.5 w-[76px] text-[10px] font-mono text-center">
            <div />
            <div className="bg-sky-400 text-slate-950 rounded py-1 font-semibold">W</div>
            <div />
            <div className="bg-slate-900/80 text-slate-200 rounded py-1">A</div>
            <div className="bg-slate-900/80 text-slate-200 rounded py-1">S</div>
            <div className="bg-slate-900/80 text-slate-200 rounded py-1">D</div>
          </div>
        );
      default:
        return <span className="font-mono font-medium" style={styleText}>{el.name}</span>;
    }
  };

  return (
    <div className="border border-neutral-800/90 rounded-xl bg-[#070709] overflow-hidden shadow-2xl">
      {/* Top Preview Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 border-b border-neutral-800/90 bg-[#0C0C0F]">
        <div className="flex items-center gap-3 text-xs text-neutral-400">
          <span className="text-neutral-100 font-medium">Sky Client Preview</span>
          <span aria-hidden="true">·</span>
          <span>
            Active Profile <span className="text-neutral-200 font-medium">{activePresetName}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 bg-neutral-900/90 border border-neutral-800 rounded-lg">
            <button
              type="button"
              onClick={() => setScreenMode('hud_editor')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screenMode === 'hud_editor' ? 'bg-neutral-200 text-neutral-950' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              HUD Editor ({menuKeyValue === 'NONE' ? 'Unbound' : menuKeyValue})
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenedFromHudEditor(false);
                setScreenMode('mods_menu');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screenMode === 'mods_menu' ? 'bg-neutral-200 text-neutral-950' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Mods Menu
            </button>
          </div>
          <button
            type="button"
            onClick={exportConfigJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-neutral-300" />
            Export config.json
          </button>
        </div>
      </div>

      {/* Interactive Full-Canvas HUD Editor */}
      {screenMode === 'hud_editor' ? (
        <div
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onPointerUp={endInteractions}
          onPointerLeave={endInteractions}
          onPointerDown={() => setSelectedHudId(null)}
          className="relative min-h-[560px] w-full select-none overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.06),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_rgba(161,161,170,0.05),_transparent_50%),linear-gradient(180deg,#0D0D10_0%,#050507_100%)]"
        >
          {/* Optional Snap Grid */}
          {snapToGrid && (
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(161,161,170,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(161,161,170,0.16) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />
          )}

          {/* Subtle Center Crosshair Axes */}
          <div className="absolute inset-y-0 left-1/2 w-px bg-white/15 pointer-events-none" />
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/15 pointer-events-none" />

          {/* Active Snap Alignment Guides */}
          {snapGuideX !== null && (
            <div
              className="absolute inset-y-0 w-px bg-white/80 pointer-events-none z-20"
              style={{ left: `${snapGuideX}%` }}
            />
          )}
          {snapGuideY !== null && (
            <div
              className="absolute inset-x-0 h-px bg-white/80 pointer-events-none z-20"
              style={{ top: `${snapGuideY}%` }}
            />
          )}

          {/* Directly Draggable & Resizable HUD Elements */}
          {hudElements.map((el) => {
            const modOn = enabledMap.get(el.moduleId) ?? true;
            if (!modOn) return null;
            if (!el.visible) return null;

            const isSelected = el.id === selectedHudId;
            const isHovered = el.id === hoveredHudId;
            const showControls = isSelected || isHovered || activeResizeId === el.id;
            const nearTop = el.yPct < 7;

            const bgRgba = el.showBackground
              ? hexToRgba(el.bgColor, el.bgOpacity)
              : 'transparent';

            return (
              <div
                key={el.id}
                onPointerEnter={() => setHoveredHudId(el.id)}
                onPointerLeave={() => setHoveredHudId((cur) => (cur === el.id ? null : cur))}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedHudId(el.id);
                  const box = e.currentTarget.getBoundingClientRect();
                  draggingRef.current = {
                    id: el.id,
                    offsetX: e.clientX - box.left,
                    offsetY: e.clientY - box.top,
                  };
                }}
                style={{
                  left: `${el.xPct}%`,
                  top: `${el.yPct}%`,
                  transform: `scale(${el.scaleX}, ${el.scaleY})`,
                  transformOrigin: 'top left',
                  opacity: el.visible ? el.opacity : 0.4,
                  backgroundColor: bgRgba,
                  borderRadius: `${el.cornerRadius}px`,
                  border: el.showBorder
                    ? `1px solid ${el.borderColor}`
                    : '1px solid transparent',
                  color: el.color,
                  textAlign: el.alignment.toLowerCase() as 'left' | 'center' | 'right',
                }}
                className={`group absolute px-2.5 py-1.5 cursor-grab active:cursor-grabbing transition-[box-shadow] ${
                  isSelected
                    ? 'ring-1 ring-neutral-300 shadow-[0_0_0_1px_rgba(212,212,216,0.45)] z-20'
                    : isHovered
                    ? 'ring-1 ring-neutral-500/70 z-10'
                    : ''
                }`}
              >
                {renderHudPreviewContent(el)}

                {/* Per-Element Inline Action Bar (Gear Settings + Visibility Eye) */}
                {showControls && activeResizeId !== el.id && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      transform: `scale(${1 / el.scaleX}, ${1 / el.scaleY})`,
                      transformOrigin: nearTop ? 'top right' : 'bottom right',
                    }}
                    className={`absolute right-0 flex items-center gap-1 z-30 ${
                      nearTop ? '-bottom-7' : '-top-7'
                    }`}
                  >
                    <button
                      type="button"
                      title={`Settings & Background for ${el.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openDirectHudSettings(el);
                      }}
                      className="flex items-center justify-center w-6 h-6 rounded bg-black/85 hover:bg-neutral-200 text-neutral-100 hover:text-neutral-950 border border-neutral-500/70 shadow-md transition-colors cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={el.visible ? 'Hide element' : 'Show element'}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateHud(el.id, { visible: !el.visible });
                      }}
                      className="flex items-center justify-center w-6 h-6 rounded bg-black/85 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 shadow-md transition-colors cursor-pointer"
                    >
                      {el.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-rose-400" />
                      )}
                    </button>
                  </div>
                )}

                {/* Direct Corner & Edge Resize Handles */}
                {showControls && (
                  <>
                    {/* 4 Corner Handles */}
                    <div
                      onPointerDown={(e) => startResize(e, el, 'nw')}
                      title="Drag corner to resize"
                      className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-[2px] bg-neutral-200 border border-neutral-950 cursor-nwse-resize hover:bg-white shadow"
                    />
                    <div
                      onPointerDown={(e) => startResize(e, el, 'ne')}
                      title="Drag corner to resize"
                      className="absolute -right-1.5 -top-1.5 w-3 h-3 rounded-[2px] bg-neutral-200 border border-neutral-950 cursor-nesw-resize hover:bg-white shadow"
                    />
                    <div
                      onPointerDown={(e) => startResize(e, el, 'se')}
                      title="Drag corner to resize"
                      className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-[2px] bg-neutral-200 border border-neutral-950 cursor-nwse-resize hover:bg-white shadow"
                    />
                    <div
                      onPointerDown={(e) => startResize(e, el, 'sw')}
                      title="Drag corner to resize"
                      className="absolute -left-1.5 -bottom-1.5 w-3 h-3 rounded-[2px] bg-neutral-200 border border-neutral-950 cursor-nesw-resize hover:bg-white shadow"
                    />

                    {/* Independent Width / Height Edge Handles */}
                    <div
                      onPointerDown={(e) => startResize(e, el, 'e')}
                      title="Drag edge to resize width"
                      className="absolute -right-1 top-1/2 -translate-y-1/2 w-1.5 h-3.5 rounded-sm bg-neutral-300/90 border border-neutral-950 cursor-ew-resize hover:bg-white"
                    />
                    <div
                      onPointerDown={(e) => startResize(e, el, 's')}
                      title="Drag edge to resize height"
                      className="absolute left-1/2 -bottom-1 -translate-x-1/2 h-1.5 w-3.5 rounded-sm bg-neutral-300/90 border border-neutral-950 cursor-ns-resize hover:bg-white"
                    />
                  </>
                )}

                {/* Live Scale Readout while dragging a resize handle */}
                {activeResizeId === el.id && (
                  <div
                    style={{
                      transform: `scale(${1 / el.scaleX}, ${1 / el.scaleY})`,
                      transformOrigin: 'top left',
                    }}
                    className="absolute left-0 -bottom-6 px-1.5 py-0.5 rounded bg-black/90 border border-neutral-500/70 font-mono text-[10px] text-neutral-200 whitespace-nowrap pointer-events-none"
                  >
                    {Math.abs(el.scaleX - el.scaleY) < 0.03
                      ? `${el.scaleX.toFixed(2)}x`
                      : `${el.scaleX.toFixed(2)}x × ${el.scaleY.toFixed(2)}x`}
                  </div>
                )}
              </div>
            );
          })}

          {/* Central Sleek MODS Button */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
          >
              <button
                type="button"
                onClick={() => {
                  setOptionsHudId(null);
                  setOptionsModuleId(null);
                  setOpenedFromHudEditor(false);
                  setScreenMode('mods_menu');
                }}
                className="flex items-center gap-2.5 px-7 py-2.5 rounded-xl bg-black/75 hover:bg-neutral-900/85 backdrop-blur-md border border-neutral-500/75 text-neutral-100 font-display font-semibold tracking-wider text-sm shadow-[0_8px_30px_rgba(0,0,0,0.65)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <SkyCrestSvg className="w-6 h-6" />
                MODS
              </button>
            </div>

            {/* Subtle Bottom Usage Hint */}
            <div className="absolute bottom-3 inset-x-0 text-center text-[11px] text-neutral-400/90 pointer-events-none px-4">
              Drag any element to move · Drag corner or edge handles directly to resize · Click the{' '}
              <span className="text-neutral-200 font-medium">Gear</span> icon on any HUD element for background &amp; style settings
            </div>
          </div>
      ) : (
        /* Translucent Black & Grey Sky Client Menu over atmospheric world backdrop */
        <div className="relative min-h-[560px] flex flex-col bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.09),_transparent_55%),radial-gradient(circle_at_bottom_left,_rgba(161,161,170,0.08),_transparent_50%),linear-gradient(180deg,#16161B_0%,#0A0A0D_100%)] p-3 sm:p-4">
          {/* Faint simulated grid behind translucent glass so transparency is tangible */}
          <div
            className="absolute inset-0 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />

          <div className="relative flex-1 flex flex-col rounded-xl bg-black/68 backdrop-blur-md border border-neutral-700/60 overflow-hidden shadow-2xl">
            {/* Menu Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-neutral-800/80 bg-black/40">
              <div className="flex items-center gap-3">
                <SkyCrestSvg className="w-7 h-7" />
                <span className="font-display font-bold tracking-wider text-sm">
                  <span className="text-neutral-100">SKY</span>{' '}
                  <span className="text-neutral-400">CLIENT</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {(['MODS', 'SETTINGS'] as TopTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setTopTab(tab);
                      setOptionsModuleId(null);
                      setOptionsHudId(null);
                      setOpenedFromHudEditor(false);
                    }}
                    className={`px-4 py-1.5 text-xs font-semibold tracking-wide rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      topTab === tab && !optionsModule && !optionsHud
                        ? 'bg-neutral-800/90 border-neutral-300/80 text-neutral-100'
                        : 'bg-black/45 border-neutral-800/90 text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setScreenMode('hud_editor')}
                aria-label="Return to HUD Editor"
                className="p-1.5 rounded-md bg-neutral-900/75 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Menu Body: Sidebar + Content */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12">
              {/* Left Profiles Sidebar */}
              <aside className="md:col-span-3 border-b md:border-b-0 md:border-r border-neutral-800/80 bg-black/40 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium tracking-wider text-neutral-500 mb-2">PROFILES</div>
                  {[DEFAULT_PROFILE_NAME, ...Object.keys(customProfiles)].map((pName) => {
                    const active = pName === activePresetName;
                    const isDefault = pName === DEFAULT_PROFILE_NAME;
                    return (
                      <div
                        key={pName}
                        className={`group flex items-center justify-between rounded-md border transition-colors ${
                          active
                            ? 'bg-neutral-800/85 border-neutral-300/80 text-neutral-100'
                            : 'bg-black/40 border-neutral-800/80 text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => loadProfile(pName)}
                          className="flex-1 text-left px-3 py-2 text-xs font-medium cursor-pointer truncate"
                        >
                          {pName}
                        </button>
                        {!isDefault && (
                          <button
                            type="button"
                            aria-label={`Delete ${pName}`}
                            onClick={() => {
                              setCustomProfiles((prev) => {
                                const next = { ...prev };
                                delete next[pName];
                                return next;
                              });
                              if (active) loadProfile(DEFAULT_PROFILE_NAME);
                            }}
                            className="px-2 py-2 text-xs text-neutral-500 hover:text-rose-400 cursor-pointer opacity-70 group-hover:opacity-100"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-2 border-t border-neutral-800/70">
                  {creatingProfile ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = newProfileInput.trim();
                        if (trimmed && trimmed !== DEFAULT_PROFILE_NAME) {
                          setCustomProfiles((prev) => ({
                            ...prev,
                            [trimmed]: { modules, hudElements },
                          }));
                          setActivePresetName(trimmed);
                        }
                        setCreatingProfile(false);
                        setNewProfileInput('');
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={newProfileInput}
                        onChange={(e) => setNewProfileInput(e.target.value)}
                        placeholder="Profile name..."
                        autoFocus
                        className="w-full px-2.5 py-1.5 text-xs bg-black/60 border border-neutral-400 rounded text-neutral-100 focus:outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreatingProfile(true)}
                      className="w-full py-2 text-xs font-medium rounded-md bg-neutral-900/75 hover:bg-neutral-800/85 border border-neutral-800 text-neutral-300 transition-colors cursor-pointer"
                    >
                      SAVE AS NEW PROFILE
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setScreenMode('hud_editor')}
                    className="w-full py-2 text-xs font-semibold rounded-md bg-neutral-200 hover:bg-white text-neutral-950 transition-colors cursor-pointer"
                  >
                    EDIT HUD LAYOUT
                  </button>
                </div>
              </aside>

              {/* Main Content */}
              <div className="md:col-span-9 p-5 overflow-y-auto max-h-[500px]">
                {optionsModule || optionsHud ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-800">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (openedFromHudEditor) {
                              setOptionsModuleId(null);
                              setOptionsHudId(null);
                              setOpenedFromHudEditor(false);
                              setScreenMode('hud_editor');
                            } else {
                              setOptionsModuleId(null);
                              setOptionsHudId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-neutral-800/90 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          {openedFromHudEditor ? 'Back to HUD Editor' : 'Back'}
                        </button>
                        <div>
                          <h4 className="text-base font-semibold text-neutral-100">
                            {optionsHud ? optionsHud.name : optionsModule?.name}
                          </h4>
                          <p className="text-xs text-neutral-400">
                            {optionsModule?.description ?? 'Customize HUD background, border, colors, and layout.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {optionsHud && (
                          <button
                            type="button"
                            onClick={() => {
                              const def = INITIAL_HUD_ELEMENTS.find((d) => d.id === optionsHud.id);
                              if (def) updateHud(optionsHud.id, def);
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-neutral-800/90 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 cursor-pointer"
                          >
                            Reset Style
                          </button>
                        )}
                        {optionsModule && (
                          <button
                            type="button"
                            onClick={() => toggleModule(optionsModule.id)}
                            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                              optionsModule.enabled ? 'bg-emerald-500 text-neutral-950' : 'bg-rose-600 text-white'
                            }`}
                          >
                            {optionsModule.enabled ? 'ENABLED' : 'DISABLED'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Module Options Section */}
                    {optionsModule && optionsModule.options.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold tracking-wider text-neutral-300">
                          MODULE OPTIONS
                        </div>
                        {optionsModule.options.map((opt) => (
                          <div
                            key={opt.id}
                            className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90"
                          >
                            <span className="text-sm text-neutral-200">{opt.label}</span>
                            {opt.type === 'boolean' && (
                              <input
                                type="checkbox"
                                checked={Boolean(opt.value)}
                                onChange={(e) => handleOptionChange(optionsModule.id, opt.id, e.target.checked)}
                                className="w-4 h-4 accent-neutral-300 cursor-pointer"
                              />
                            )}
                            {opt.type === 'number' && (
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <input
                                  type="range"
                                  min={opt.min}
                                  max={opt.max}
                                  step={opt.step}
                                  value={Number(opt.value)}
                                  onChange={(e) => handleOptionChange(optionsModule.id, opt.id, Number(e.target.value))}
                                  className="flex-1 accent-neutral-300"
                                />
                                <span className="font-mono text-xs text-neutral-200 w-14 text-right tabular-nums">
                                  {opt.value}
                                  {opt.suffix}
                                </span>
                              </div>
                            )}
                            {opt.type === 'enum' && opt.choices && (
                              <div className="flex items-center gap-1 bg-black/60 p-1 rounded border border-neutral-800">
                                {opt.choices.map((ch) => (
                                  <button
                                    key={ch}
                                    type="button"
                                    onClick={() => handleOptionChange(optionsModule.id, opt.id, ch)}
                                    className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                                      opt.value === ch
                                        ? 'bg-neutral-200 text-neutral-950'
                                        : 'text-neutral-400 hover:text-neutral-200'
                                    }`}
                                  >
                                    {ch}
                                  </button>
                                ))}
                              </div>
                            )}
                            {opt.type === 'color' && (
                              <div className="flex items-center gap-1.5">
                                {TEXT_SWATCHES.map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() => handleOptionChange(optionsModule.id, opt.id, hex)}
                                    style={{ backgroundColor: hex }}
                                    className={`w-5 h-5 rounded cursor-pointer ${
                                      opt.value === hex ? 'ring-2 ring-white' : ''
                                    }`}
                                  />
                                ))}
                              </div>
                            )}
                            {opt.type === 'keybind' && (() => {
                              const isListening =
                                listeningKeybind?.modId === optionsModule.id && listeningKeybind?.optId === opt.id;
                              const keyStr = String(opt.value || 'NONE');
                              const isUnbound = keyStr === 'NONE';
                              return (
                                <div className="flex items-center gap-2">
                                  {!isListening && (
                                    <span className="text-[11px] text-neutral-500 hidden sm:inline">
                                      {isUnbound ? 'Click to bind' : 'R-Click to clear'}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setListeningKeybind({ modId: optionsModule.id, optId: opt.id });
                                    }}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleOptionChange(optionsModule.id, opt.id, 'NONE');
                                      setListeningKeybind(null);
                                    }}
                                    className={`min-w-[84px] px-3 py-1.5 text-xs font-mono font-semibold rounded border transition-colors cursor-pointer ${
                                      isListening
                                        ? 'bg-neutral-800 border-white text-white'
                                        : isUnbound
                                        ? 'bg-black/50 border-neutral-800 text-neutral-500 hover:text-neutral-200 hover:border-neutral-600'
                                        : 'bg-neutral-800/90 border-neutral-400/80 text-neutral-100 hover:bg-neutral-700'
                                    }`}
                                  >
                                    {isListening ? 'Press key...' : keyStr}
                                  </button>
                                </div>
                              );
                            })()}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* HUD Appearance, Background & Style Section */}
                    {optionsHud && (
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold tracking-wider text-neutral-300">
                          HUD APPEARANCE &amp; BACKGROUND
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex items-center justify-between px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90 text-sm text-neutral-200 cursor-pointer">
                            <span>Visible on HUD</span>
                            <input
                              type="checkbox"
                              checked={optionsHud.visible}
                              onChange={(e) => updateHud(optionsHud.id, { visible: e.target.checked })}
                              className="w-4 h-4 accent-neutral-300"
                            />
                          </label>
                          <label className="flex items-center justify-between px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90 text-sm text-neutral-200 cursor-pointer">
                            <span>Show Background</span>
                            <input
                              type="checkbox"
                              checked={optionsHud.showBackground}
                              onChange={(e) => updateHud(optionsHud.id, { showBackground: e.target.checked })}
                              className="w-4 h-4 accent-neutral-300"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Background Color</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {BG_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Background ${hex}`}
                                onClick={() => updateHud(optionsHud.id, { bgColor: hex, showBackground: true })}
                                style={{ backgroundColor: hex }}
                                className={`w-5 h-5 rounded border border-neutral-600 cursor-pointer ${
                                  optionsHud.bgColor === hex ? 'ring-2 ring-white' : ''
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Background Opacity</span>
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={optionsHud.bgOpacity}
                              onChange={(e) => updateHud(optionsHud.id, { bgOpacity: Number(e.target.value) })}
                              className="flex-1 accent-neutral-300"
                            />
                            <span className="font-mono text-xs text-neutral-200 w-12 text-right tabular-nums">
                              {Math.round(optionsHud.bgOpacity * 100)}%
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <label className="flex items-center gap-2.5 text-sm text-neutral-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={optionsHud.showBorder}
                              onChange={(e) => updateHud(optionsHud.id, { showBorder: e.target.checked })}
                              className="w-4 h-4 accent-neutral-300"
                            />
                            <span>Show Border</span>
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {TEXT_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Border ${hex}`}
                                onClick={() => updateHud(optionsHud.id, { borderColor: hex, showBorder: true })}
                                style={{ backgroundColor: hex }}
                                className={`w-5 h-5 rounded cursor-pointer ${
                                  optionsHud.borderColor === hex && optionsHud.showBorder ? 'ring-2 ring-white' : ''
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Corner Radius</span>
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <input
                              type="range"
                              min={0}
                              max={8}
                              step={1}
                              value={optionsHud.cornerRadius}
                              onChange={(e) => updateHud(optionsHud.id, { cornerRadius: Number(e.target.value) })}
                              className="flex-1 accent-neutral-300"
                            />
                            <span className="font-mono text-xs text-neutral-200 w-12 text-right tabular-nums">
                              {optionsHud.cornerRadius}px
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Element Opacity</span>
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <input
                              type="range"
                              min={0.2}
                              max={1}
                              step={0.05}
                              value={optionsHud.opacity}
                              onChange={(e) => updateHud(optionsHud.id, { opacity: Number(e.target.value) })}
                              className="flex-1 accent-neutral-300"
                            />
                            <span className="font-mono text-xs text-neutral-200 w-12 text-right tabular-nums">
                              {Math.round(optionsHud.opacity * 100)}%
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Text Size</span>
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <input
                              type="range"
                              min={0.75}
                              max={1.75}
                              step={0.05}
                              value={optionsHud.textSize}
                              onChange={(e) => updateHud(optionsHud.id, { textSize: Number(e.target.value) })}
                              className="flex-1 accent-neutral-300"
                            />
                            <span className="font-mono text-xs text-neutral-200 w-12 text-right tabular-nums">
                              {optionsHud.textSize.toFixed(2)}x
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-black/45 border border-neutral-800/90">
                          <span className="text-sm text-neutral-200">Text Color</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {TEXT_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Text Color ${hex}`}
                                onClick={() => updateHud(optionsHud.id, { color: hex })}
                                style={{ backgroundColor: hex }}
                                className={`w-5 h-5 rounded cursor-pointer ${
                                  optionsHud.color === hex ? 'ring-2 ring-white' : ''
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-black/45 border border-neutral-800/90">
                            <span className="text-xs text-neutral-300">Alignment</span>
                            <div className="flex items-center gap-1 bg-black/60 p-0.5 rounded border border-neutral-800">
                              {(['LEFT', 'CENTER', 'RIGHT'] as const).map((al) => (
                                <button
                                  key={al}
                                  type="button"
                                  onClick={() => updateHud(optionsHud.id, { alignment: al })}
                                  className={`px-2 py-1 text-[10px] font-medium rounded cursor-pointer ${
                                    optionsHud.alignment === al
                                      ? 'bg-neutral-200 text-neutral-950'
                                      : 'text-neutral-400 hover:text-neutral-200'
                                  }`}
                                >
                                  {al}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-black/45 border border-neutral-800/90">
                            <span className="text-xs text-neutral-300">Font Style</span>
                            <div className="flex items-center gap-1 bg-black/60 p-0.5 rounded border border-neutral-800">
                              {(['SHADOW', 'CLEAN', 'SMOOTH', 'OUTLINE'] as const).map((fs) => (
                                <button
                                  key={fs}
                                  type="button"
                                  onClick={() => updateHud(optionsHud.id, { fontStyle: fs })}
                                  className={`px-2 py-1 text-[10px] font-medium rounded cursor-pointer ${
                                    optionsHud.fontStyle === fs
                                      ? 'bg-neutral-200 text-neutral-950'
                                      : 'text-neutral-400 hover:text-neutral-200'
                                  }`}
                                >
                                  {fs}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : topTab === 'MODS' ? (
                  <div className="space-y-4">
                    {/* Filter + Search Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['ALL', 'NEW', 'HUD', 'PVP', 'VISUALS', 'PERF', 'GENERAL'] as FilterTab[]).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFilterTab(f)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
                              filterTab === f
                                ? 'bg-neutral-200 border-neutral-200 text-neutral-950'
                                : f === 'NEW'
                                ? 'bg-neutral-800/80 border-neutral-700 text-rose-400 hover:bg-neutral-800'
                                : 'bg-black/45 border-neutral-800 text-neutral-300 hover:bg-neutral-900/80'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                      <div className="relative flex-1 min-w-[160px] max-w-[220px]">
                        <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="search mods..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-black/50 border border-neutral-800 text-neutral-200 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-400"
                        />
                      </div>
                    </div>

                    {/* Lunar-Style 3-Column Horizontal Row Cards on Translucent Black/Grey */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {filteredModules.map((mod) => (
                        <div
                          key={mod.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleModule(mod.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleModule(mod.id);
                            }
                          }}
                          title={`Click to ${mod.enabled ? 'disable' : 'enable'} ${mod.name}`}
                          className={`group flex items-center justify-between h-10 rounded-[5px] bg-black/55 hover:bg-neutral-900/75 border transition-colors cursor-pointer select-none overflow-hidden ${
                            mod.enabled
                              ? 'border-emerald-500/90 hover:border-emerald-400'
                              : 'border-rose-600/90 hover:border-rose-500'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 pl-3 pr-2 min-w-0 flex-1">
                            <ModuleIcon id={mod.id} active={mod.enabled} />
                            <div className="flex items-start gap-1 min-w-0">
                              <span
                                className={`text-[13px] font-medium truncate ${
                                  mod.enabled ? 'text-neutral-100' : 'text-neutral-400'
                                }`}
                              >
                                {mod.name}
                              </span>
                              {mod.isNew && (
                                <span className="text-[9px] font-bold tracking-wide text-rose-500 uppercase leading-none mt-0.5 shrink-0">
                                  NEW
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center h-full shrink-0">
                            <span className="w-px h-5 bg-neutral-700/70" aria-hidden="true" />
                            <button
                              type="button"
                              title={`Configure ${mod.name}`}
                              aria-label={`Configure ${mod.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openModuleSettings(mod);
                              }}
                              className="h-full px-2.5 flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <h4 className="text-sm font-semibold text-neutral-100">HUD Editor Options</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-black/45 border border-neutral-800/90">
                          <div className="flex items-center gap-2.5">
                            <Grid className="w-4 h-4 text-neutral-300" />
                            <div>
                              <div className="text-sm font-medium text-neutral-100">Grid &amp; Edge Snap</div>
                              <div className="text-xs text-neutral-400">Snap HUD elements while dragging</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSnapToGrid((s) => !s)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                              snapToGrid ? 'bg-emerald-500 text-neutral-950' : 'bg-neutral-700 text-neutral-200'
                            }`}
                          >
                            {snapToGrid ? 'ON' : 'OFF'}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-black/45 border border-neutral-800/90">
                          <div className="flex items-center gap-2.5">
                            <RotateCcw className="w-4 h-4 text-neutral-300" />
                            <div>
                              <div className="text-sm font-medium text-neutral-100">Reset HUD Layout</div>
                              <div className="text-xs text-neutral-400">Restore default positions &amp; scale</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={resetAllHud}
                            className="px-3 py-1.5 text-xs font-medium rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-black/45 border border-neutral-800/90 sm:col-span-2">
                          <div className="flex items-center gap-2.5">
                            <Keyboard className="w-4 h-4 text-neutral-300" />
                            <div>
                              <div className="text-sm font-medium text-neutral-100">HUD Editor / Menu Keybind</div>
                              <div className="text-xs text-neutral-400">
                                Click to bind keyboard key or side mouse button (Right-click to clear)
                              </div>
                            </div>
                          </div>
                          {(() => {
                            const isListening =
                              listeningKeybind?.modId === 'client_theme' && listeningKeybind?.optId === 'menuKey';
                            const isUnbound = menuKeyValue === 'NONE';
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setListeningKeybind({ modId: 'client_theme', optId: 'menuKey' });
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleOptionChange('client_theme', 'menuKey', 'NONE');
                                  setListeningKeybind(null);
                                }}
                                className={`min-w-[92px] px-3 py-1.5 text-xs font-mono font-semibold rounded border transition-colors cursor-pointer shrink-0 ${
                                  isListening
                                    ? 'bg-neutral-800 border-white text-white'
                                    : isUnbound
                                    ? 'bg-black/50 border-neutral-800 text-neutral-500 hover:text-neutral-200'
                                    : 'bg-neutral-800/90 border-neutral-400/80 text-neutral-100 hover:bg-neutral-700'
                                }`}
                              >
                                {isListening ? 'Press key...' : menuKeyValue}
                              </button>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <h4 className="text-sm font-semibold text-neutral-100">Global Client Settings</h4>
                      {modules
                        .filter((m) => m.category === 'SETTINGS' || m.category === 'PERF')
                        .map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-4 p-4 rounded-lg bg-black/45 border border-neutral-800/90"
                          >
                            <div>
                              <div className="text-sm font-medium text-neutral-100">{m.name}</div>
                              <div className="text-xs text-neutral-400">{m.description}</div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => openModuleSettings(m)}
                                className="px-3 py-1.5 text-xs font-medium rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                              >
                                Configure
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleModule(m.id)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                                  m.enabled ? 'bg-emerald-500 text-neutral-950' : 'bg-neutral-700 text-neutral-200'
                                }`}
                              >
                                {m.enabled ? 'ON' : 'OFF'}
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
