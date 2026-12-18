import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Eye, Flame, Home, Sprout, Users, Waves } from 'lucide-react';
import { ACTION_LABELS } from '../engine/presets';
import type {
  ActionType,
  Character,
  SectorId,
  SimulationState,
} from '../types/simulation';

type LivingIslandMapProps = {
  sim: SimulationState;
  isPlaying: boolean;
  onSelectCharacter: (charId: string) => void;
};

type AgentAnimState = {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  phase: number;
  lastSector: SectorId;
  lastDaySeen: number;
};

type SectorGeometry = {
  id: SectorId;
  cx: number; // normalized 0..1
  cy: number; // normalized 0..1
  rx: number;
  ry: number;
  label: string;
  baseColor: string;
  accentColor: string;
};

const SECTOR_GEO: Record<SectorId, SectorGeometry> = {
  floresta: {
    id: 'floresta',
    cx: 0.28,
    cy: 0.30,
    rx: 0.17,
    ry: 0.15,
    label: 'Floresta Alta',
    baseColor: '#4E7A52',
    accentColor: '#355B39',
  },
  vale: {
    id: 'vale',
    cx: 0.69,
    cy: 0.29,
    rx: 0.17,
    ry: 0.15,
    label: 'Vale Fertil',
    baseColor: '#789A54',
    accentColor: '#5B7C3B',
  },
  fonte: {
    id: 'fonte',
    cx: 0.49,
    cy: 0.47,
    rx: 0.14,
    ry: 0.13,
    label: 'Nascente Central',
    baseColor: '#6D8E62',
    accentColor: '#1E8296',
  },
  praia: {
    id: 'praia',
    cx: 0.31,
    cy: 0.72,
    rx: 0.18,
    ry: 0.13,
    label: 'Praia do Desembarque',
    baseColor: '#DFC99B',
    accentColor: '#C5AA76',
  },
  recifes: {
    id: 'recifes',
    cx: 0.72,
    cy: 0.70,
    rx: 0.17,
    ry: 0.13,
    label: 'Costa dos Recifes',
    baseColor: '#C9BE9B',
    accentColor: '#187B8C',
  },
};

const TRAILS: Array<[SectorId, SectorId]> = [
  ['praia', 'fonte'],
  ['praia', 'recifes'],
  ['praia', 'floresta'],
  ['fonte', 'floresta'],
  ['fonte', 'vale'],
  ['fonte', 'recifes'],
  ['vale', 'recifes'],
];

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function getActionBadge(action: ActionType): { symbol: string; color: string } | null {
  switch (action) {
    case 'attack':
      return { symbol: '!', color: '#DC2626' };
    case 'assassinate':
      return { symbol: '†', color: '#7F1D1D' };
    case 'clan_war':
      return { symbol: '⚔', color: '#991B1B' };
    case 'steal':
      return { symbol: '$', color: '#D97706' };
    case 'experiment':
      return { symbol: '*', color: '#F59E0B' };
    case 'treat_sick':
      return { symbol: '+', color: '#10B981' };
    case 'build_shelter':
      return { symbol: '^', color: '#78350F' };
    case 'rebel':
      return { symbol: '!', color: '#991B1B' };
    case 'propose_law':
      return { symbol: '§', color: '#0F5E6B' };
    case 'explore_nature':
      return { symbol: '?', color: '#2F6F4E' };
    case 'solo_impulse':
      return { symbol: '•', color: '#475569' };
    default:
      return null;
  }
}

function getSectorTarget(
  char: Character,
  daySeed: number
): { nx: number; ny: number } {
  const geo = SECTOR_GEO[char.sectorId];
  const h1 = hashStr(`${char.id}_x_${daySeed}`);
  const h2 = hashStr(`${char.id}_y_${daySeed}`);
  const angle = h1 * Math.PI * 2;
  const dist = 0.22 + h2 * 0.62;

  let offsetX = Math.cos(angle) * geo.rx * dist;
  let offsetY = Math.sin(angle) * geo.ry * dist;

  // Atratores naturais dentro do setor conforme a acao atual
  if (char.lastAction === 'fetch_water' && char.sectorId === 'fonte') {
    offsetX *= 0.35;
    offsetY *= 0.35;
  } else if (char.lastAction === 'fish' && char.sectorId === 'recifes') {
    offsetX = Math.abs(offsetX) * 0.65 + 0.04;
    offsetY = Math.abs(offsetY) * 0.65 + 0.03;
  } else if (char.lastAction === 'farm' && char.sectorId === 'vale') {
    offsetX = (h1 - 0.5) * 0.14;
    offsetY = (h2 - 0.5) * 0.10;
  } else if (char.lastAction === 'mine_stone') {
    offsetX = -geo.rx * 0.45 + (h1 - 0.5) * 0.05;
    offsetY = -geo.ry * 0.35 + (h2 - 0.5) * 0.05;
  }

  return {
    nx: Math.max(0.08, Math.min(0.92, geo.cx + offsetX)),
    ny: Math.max(0.10, Math.min(0.88, geo.cy + offsetY)),
  };
}

function computeEraLabel(sim: SimulationState): { era: string; step: number } {
  const ids = new Set(sim.discoveries.map((d) => d.id));
  if (ids.has('metalurgia')) return { era: 'Era da Forja e Metal', step: 5 };
  if (ids.has('agricultura') || ids.has('armazem_poco')) {
    return { era: 'Era Agricola e Urbana', step: 4 };
  }
  if (sim.tribes.length >= 2 || sim.laws.length >= 1) {
    return { era: 'Era das Tribos e Leis', step: 3 };
  }
  if (ids.has('fogueira') || ids.has('ferramentas_pedra')) {
    return { era: 'Era do Fogo e Pedra', step: 2 };
  }
  return { era: 'Era do Naufragio', step: 1 };
}

function getActiveClimate(sim: SimulationState): 'normal' | 'frio_extremo' | 'seca_severa' | 'tempestades' {
  for (let i = sim.activeRules.length - 1; i >= 0; i--) {
    const sev = sim.activeRules[i].modifiers.worldModifiers.climateSeverity;
    if (sev && sev !== 'normal') return sev;
  }
  if (sim.presetId === 'inverno_rigoroso') return 'frio_extremo';
  return 'normal';
}

export const LivingIslandMap: React.FC<LivingIslandMapProps> = ({
  sim,
  isPlaying,
  onSelectCharacter,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const agentsRef = useRef<Map<string, AgentAnimState>>(new Map());
  const cameraRef = useRef<{ scale: number; ox: number; oy: number }>({ scale: 1, ox: 0, oy: 0 });
  const simRef = useRef<SimulationState>(sim);
  simRef.current = sim;

  const [selectedSectorId, setSelectedSectorId] = useState<SectorId | null>(null);
  const [followAvatar, setFollowAvatar] = useState(false);
  const [showNames, setShowNames] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [hoveredChar, setHoveredChar] = useState<{
    char: Character;
    x: number;
    y: number;
  } | null>(null);

  const followAvatarRef = useRef(followAvatar);
  followAvatarRef.current = followAvatar;
  const showNamesRef = useRef(showNames);
  showNamesRef.current = showNames;
  const showWeatherRef = useRef(showWeather);
  showWeatherRef.current = showWeather;
  const selectedSectorRef = useRef(selectedSectorId);
  selectedSectorRef.current = selectedSectorId;

  const aliveChars = useMemo(
    () => sim.characters.filter((c) => c.status === 'vivo'),
    [sim.characters]
  );

  const tribeColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of sim.tribes) map.set(t.id, t.color);
    return map;
  }, [sim.tribes]);

  const tribeColorMapRef = useRef(tribeColorMap);
  tribeColorMapRef.current = tribeColorMap;

  const playerAvatar = useMemo(
    () => (sim.playerAvatarId ? sim.characters.find((c) => c.id === sim.playerAvatarId) ?? null : null),
    [sim.characters, sim.playerAvatarId]
  );

  // Sincroniza alvos de movimento quando o dia ou setor muda
  useEffect(() => {
    const agents = agentsRef.current;
    const dayBucket = Math.floor(sim.totalDaysElapsed);

    const aliveIds = new Set<string>();
    for (const char of aliveChars) {
      aliveIds.add(char.id);
      const existing = agents.get(char.id);
      const target = getSectorTarget(char, dayBucket);

      if (!existing) {
        agents.set(char.id, {
          x: target.nx,
          y: target.ny,
          targetX: target.nx,
          targetY: target.ny,
          phase: hashStr(char.id) * Math.PI * 2,
          lastSector: char.sectorId,
          lastDaySeen: dayBucket,
        });
      } else if (existing.lastSector !== char.sectorId || existing.lastDaySeen !== dayBucket) {
        existing.targetX = target.nx;
        existing.targetY = target.ny;
        existing.lastSector = char.sectorId;
        existing.lastDaySeen = dayBucket;
      }
    }

    for (const key of agents.keys()) {
      if (!aliveIds.has(key)) agents.delete(key);
    }
  }, [aliveChars, sim.totalDaysElapsed]);

  // Loop de renderizacao a 60fps
  useEffect(() => {
    let rafId = 0;
    const particles = Array.from({ length: 65 }, (_, idx) => ({
      x: (idx * 0.173) % 1,
      y: (idx * 0.391) % 1,
      speed: 0.4 + ((idx * 19) % 10) * 0.08,
      size: 1.2 + (idx % 3) * 0.7,
    }));

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(320, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const s = simRef.current;

      // Camera suave ao seguir Avatar #101
      const cam = cameraRef.current;
      let targetScale = 1;
      let targetOx = 0;
      let targetOy = 0;
      if (followAvatarRef.current && s.playerAvatarId) {
        const av = agentsRef.current.get(s.playerAvatarId);
        if (av) {
          targetScale = 1.45;
          const rawOx = width * 0.5 - av.x * width * targetScale;
          const rawOy = height * 0.5 - av.y * height * targetScale;
          targetOx = Math.min(0, Math.max(width - width * targetScale, rawOx));
          targetOy = Math.min(0, Math.max(height - height * targetScale, rawOy));
        }
      }
      cam.scale += (targetScale - cam.scale) * 0.12;
      cam.ox += (targetOx - cam.ox) * 0.12;
      cam.oy += (targetOy - cam.oy) * 0.12;

      ctx.translate(cam.ox, cam.oy);
      ctx.scale(cam.scale, cam.scale);

      const climate = getActiveClimate(s);
      const tSec = now * 0.001;
      const knownTechs = new Set(s.discoveries.map((d) => d.id));
      const activeSectorSel = selectedSectorRef.current;

      // 1. Oceano animado ao redor da ilha
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (climate === 'tempestades') {
        oceanGrad.addColorStop(0, '#1B3A4B');
        oceanGrad.addColorStop(1, '#122936');
      } else if (climate === 'frio_extremo') {
        oceanGrad.addColorStop(0, '#2B5368');
        oceanGrad.addColorStop(1, '#1C3B4D');
      } else {
        oceanGrad.addColorStop(0, '#1E6478');
        oceanGrad.addColorStop(1, '#144B5E');
      }
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // Ondas suaves no oceano
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) {
        const wy = ((i + 0.5) / 14) * height;
        const wx = ((i * 137 + tSec * 14) % (width + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 24, wy - 4, wx + 48, wy);
        ctx.stroke();
      }

      // 2. Contorno da Ilha (Espuma costeira + Areia + Massa de terra)
      const drawIslandPath = (scalePad = 0) => {
        const cx = width * 0.5;
        const cy = height * 0.51;
        const rx = width * 0.42 + scalePad;
        const ry = height * 0.40 + scalePad;
        ctx.beginPath();
        const pts = 40;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const wobble =
            1 +
            Math.sin(a * 3 + 0.4) * 0.06 +
            Math.cos(a * 5 - 1.1) * 0.04 +
            Math.sin(a * 2 + 2.0) * 0.05;
          const px = cx + Math.cos(a) * rx * wobble;
          const py = cy + Math.sin(a) * ry * wobble;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // Espuma da mare pulsante
      const foamPad = 11 + Math.sin(tSec * 1.6) * 2.5;
      drawIslandPath(foamPad);
      ctx.fillStyle = 'rgba(220, 245, 248, 0.22)';
      ctx.fill();

      // Orla de areia
      drawIslandPath(4);
      ctx.fillStyle = climate === 'frio_extremo' ? '#D6DCE0' : '#E2CCA0';
      ctx.fill();

      // Miolo verde/terroso da ilha
      drawIslandPath(-10);
      ctx.fillStyle =
        climate === 'seca_severa'
          ? '#9E9B64'
          : climate === 'frio_extremo'
          ? '#7B9388'
          : '#6E945B';
      ctx.fill();

      // 3. Regioes dos 5 Setores e Estruturas Vivas
      (Object.keys(SECTOR_GEO) as SectorId[]).forEach((sectorId) => {
        const geo = SECTOR_GEO[sectorId];
        const sec = s.sectors[sectorId];
        const sx = geo.cx * width;
        const sy = geo.cy * height;
        const srx = geo.rx * width;
        const sry = geo.ry * height;
        const isSel = activeSectorSel === sectorId;

        // Mancha suave do bioma + borda territorial de cla
        const controllingTribe = sec.controllingTribeId
          ? s.tribes.find((tr) => tr.id === sec.controllingTribeId)
          : null;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sx, sy, srx, sry, 0, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        if (controllingTribe && !isSel) {
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = controllingTribe.color;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (isSel) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }
        ctx.restore();

        // Elementos especificos de cada setor
        if (sectorId === 'fonte') {
          const waterRatio = sec.waterCapacity > 0 ? Math.min(1, sec.waterAvailable / sec.waterCapacity) : 0;
          const poolR = 14 + waterRatio * 18;
          ctx.beginPath();
          ctx.ellipse(sx, sy, poolR * 1.25, poolR * 0.85, 0, 0, Math.PI * 2);
          ctx.fillStyle = sec.waterAvailable > 0 ? '#1B8DA1' : '#9C8D74';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        if (sectorId === 'praia') {
          // Casco de naufragio na praia
          ctx.save();
          ctx.translate(sx - srx * 0.45, sy + sry * 0.42);
          ctx.rotate(-0.28);
          ctx.fillStyle = '#6B4226';
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(14, -4);
          ctx.lineTo(10, 7);
          ctx.lineTo(-12, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        if (sectorId === 'floresta') {
          const woodRatio = sec.looseWoodInitial > 0 ? sec.looseWoodFinite / sec.looseWoodInitial : 0.4;
          const treeCount = Math.max(4, Math.round(4 + woodRatio * 9));
          for (let ti = 0; ti < treeCount; ti++) {
            const tx = sx + Math.cos(ti * 2.3) * srx * 0.58;
            const ty = sy + Math.sin(ti * 1.9) * sry * 0.55;
            ctx.fillStyle = climate === 'frio_extremo' ? '#3B5E52' : '#264B2C';
            ctx.beginPath();
            ctx.moveTo(tx, ty - 11);
            ctx.lineTo(tx - 6, ty + 2);
            ctx.lineTo(tx + 6, ty + 2);
            ctx.closePath();
            ctx.fill();
          }
          // Rocha de minerio
          ctx.fillStyle = '#64748B';
          ctx.beginPath();
          ctx.arc(sx - srx * 0.42, sy - sry * 0.32, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        if (sectorId === 'recifes') {
          // Pedras de recife e barcos se rede_pesca descoberta
          for (let ri = 0; ri < 4; ri++) {
            const rxp = sx + srx * 0.45 + ri * 9;
            const ryp = sy + sry * 0.35 + (ri % 2) * 8;
            ctx.fillStyle = 'rgba(20, 75, 94, 0.45)';
            ctx.beginPath();
            ctx.arc(rxp, ryp, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (knownTechs.has('rede_pesca')) {
            const bob = Math.sin(tSec * 2.2) * 2;
            ctx.fillStyle = '#7C4A26';
            ctx.beginPath();
            ctx.ellipse(sx + srx * 0.55, sy + sry * 0.52 + bob, 9, 3.5, 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (sectorId === 'vale') {
          // Lavouras aparecem quando agricultura ou farmPlotsDeveloped > 0
          const plots = Math.max(sec.farmPlotsDeveloped, knownTechs.has('agricultura') ? 3 : 0);
          if (plots > 0) {
            const rows = Math.min(5, Math.ceil(plots / 2));
            for (let r = 0; r < rows; r++) {
              ctx.fillStyle = '#4B7F2C';
              ctx.fillRect(sx - 24, sy - 10 + r * 6, 48, 3);
            }
          }
          if (sec.wellBuilt) {
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.arc(sx + 28, sy - 14, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(sx + 28, sy - 14, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });

      // 4. Trilhas entre setores
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(246, 240, 224, 0.42)';
      ctx.lineWidth = 1.5;
      for (const [a, b] of TRAILS) {
        const ga = SECTOR_GEO[a];
        const gb = SECTOR_GEO[b];
        ctx.beginPath();
        ctx.moveTo(ga.cx * width, ga.cy * height);
        ctx.lineTo(gb.cx * width, gb.cy * height);
        ctx.stroke();
      }
      ctx.restore();

      // 5. Abrigos e Fogueiras reais baseados nos habitantes de cada setor
      const charsBySector: Record<SectorId, Character[]> = {
        praia: [],
        fonte: [],
        floresta: [],
        recifes: [],
        vale: [],
      };
      for (const c of s.characters) {
        if (c.status === 'vivo') charsBySector[c.sectorId].push(c);
      }

      (Object.keys(SECTOR_GEO) as SectorId[]).forEach((sectorId) => {
        const geo = SECTOR_GEO[sectorId];
        const list = charsBySector[sectorId];
        if (list.length === 0) return;
        const sx = geo.cx * width;
        const sy = geo.cy * height;

        // Cabanas proporcionais a quem construiu abrigo
        const shelterSum = list.reduce((acc, c) => acc + c.shelterLevel, 0);
        const hutCount = Math.min(6, Math.floor(shelterSum / 4));
        for (let hi = 0; hi < hutCount; hi++) {
          const hx = sx - 36 + (hi % 3) * 16;
          const hy = sy + 18 + Math.floor(hi / 3) * 12;
          ctx.fillStyle = knownTechs.has('abrigo_solido') ? '#7C4A26' : '#A47549';
          ctx.beginPath();
          ctx.moveTo(hx, hy - 7);
          ctx.lineTo(hx - 6, hy + 2);
          ctx.lineTo(hx + 6, hy + 2);
          ctx.closePath();
          ctx.fill();
        }

        // Fogueira acesa se fogueira foi descoberta
        if (knownTechs.has('fogueira')) {
          const flicker = 3.5 + Math.sin(tSec * 9 + sx) * 1.1;
          ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
          ctx.beginPath();
          ctx.arc(sx + 16, sy + 14, flicker * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(sx + 16, sy + 14, flicker, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(sx + 16, sy + 13.5, flicker * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 6. Atualizar e desenhar todos os habitantes vivos
      const agents = agentsRef.current;
      const tColors = tribeColorMapRef.current;
      const drawnCharacters: Array<{ char: Character; px: number; py: number }> = [];

      for (const char of s.characters) {
        if (char.status !== 'vivo') continue;
        const st = agents.get(char.id);
        if (!st) continue;

        // Interpolacao suave ate o alvo (faz caminharem nas trilhas ao migrar)
        const dx = st.targetX - st.x;
        const dy = st.targetY - st.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001) {
          const step = Math.min(dist, dist > 0.09 ? 0.012 : 0.005);
          st.x += (dx / dist) * step;
          st.y += (dy / dist) * step;
        }

        const bob = Math.sin(tSec * 3.5 + st.phase) * (dist > 0.004 ? 1.8 : 0.6);
        const px = st.x * width;
        const py = st.y * height + bob;
        drawnCharacters.push({ char, px, py });
      }

      // Desenha NPCs primeiro e Avatar #101 por cima
      drawnCharacters.sort((a, b) => Number(a.char.isPlayerAvatar) - Number(b.char.isPlayerAvatar));

      for (const { char, px, py } of drawnCharacters) {
        const isAvatar = char.isPlayerAvatar;
        const color = char.tribeId ? tColors.get(char.tribeId) ?? '#0F5E6B' : '#475569';
        const radius = isAvatar ? 6.5 : char.age < 14 ? 3.2 : 4.2;

        // Sombra
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(px, py + radius + 1.5, radius * 0.9, 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Aureola de destaque para Avatar #101
        if (isAvatar) {
          const pulse = 11 + Math.sin(tSec * 4) * 2.5;
          ctx.strokeStyle = followAvatarRef.current ? '#F59E0B' : 'rgba(245, 158, 11, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, pulse, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Corpo do habitante
        ctx.fillStyle = isAvatar ? '#F59E0B' : color;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = isAvatar ? 2 : 1.2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Doente tem pequeno contorno vermelho
        if (char.infectedWith) {
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, radius + 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Indicador sutil de acao critica
        const badge = getActionBadge(char.lastAction);
        if (badge) {
          ctx.fillStyle = badge.color;
          ctx.beginPath();
          ctx.arc(px + radius + 1, py - radius - 1, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isAvatar && showNamesRef.current) {
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const tag = `${char.name.split(' ')[0]} (#101)`;
          const tw = ctx.measureText(tag).width + 10;
          ctx.fillStyle = 'rgba(20, 24, 31, 0.88)';
          ctx.fillRect(px - tw / 2, py - radius - 22, tw, 16);
          ctx.fillStyle = '#FCD34D';
          ctx.textAlign = 'center';
          ctx.fillText(tag, px, py - radius - 10);
        }
      }

      // 7. Rotulos dos Setores
      if (showNamesRef.current) {
        (Object.keys(SECTOR_GEO) as SectorId[]).forEach((sectorId) => {
          const geo = SECTOR_GEO[sectorId];
          const sx = geo.cx * width;
          const sy = geo.cy * height - geo.ry * height + 10;
          const count = charsBySector[sectorId].length;
          const text = `${geo.label} (${count})`;

          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          const tw = ctx.measureText(text).width + 14;
          ctx.fillStyle =
            activeSectorSel === sectorId
              ? 'rgba(15, 94, 107, 0.94)'
              : 'rgba(20, 24, 31, 0.72)';
          ctx.fillRect(sx - tw / 2, sy - 11, tw, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(text, sx, sy + 2);
        });
      }

      // 8. Camada de Clima Atmosferico
      if (showWeatherRef.current && climate !== 'normal') {
        if (climate === 'frio_extremo') {
          ctx.fillStyle = 'rgba(219, 234, 254, 0.14)';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (const p of particles) {
            const fx = ((p.x + Math.sin(tSec + p.y * 6) * 0.02 + 1) % 1) * width;
            const fy = ((p.y + tSec * p.speed * 0.09) % 1) * height;
            ctx.beginPath();
            ctx.arc(fx, fy, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (climate === 'tempestades') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
          ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
          ctx.lineWidth = 1.2;
          for (const p of particles) {
            const rx = ((p.x + tSec * 0.15) % 1) * width;
            const ry = ((p.y + tSec * p.speed * 0.45) % 1) * height;
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 4, ry + 11);
            ctx.stroke();
          }
        } else if (climate === 'seca_severa') {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.11)';
          ctx.fillRect(0, 0, width, height);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function findHit(clientX: number, clientY: number): {
    char: Character | null;
    sectorId: SectorId | null;
    localX: number;
    localY: number;
  } {
    const canvas = canvasRef.current;
    if (!canvas) return { char: null, sectorId: null, localX: 0, localY: 0 };
    const rect = canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    const cam = cameraRef.current;
    const worldX = (lx - cam.ox) / cam.scale;
    const worldY = (ly - cam.oy) / cam.scale;
    const nx = worldX / Math.max(1, rect.width);
    const ny = worldY / Math.max(1, rect.height);

    let closest: Character | null = null;
    let bestDist = 18 / cam.scale;
    for (const c of aliveChars) {
      const st = agentsRef.current.get(c.id);
      if (!st) continue;
      const d = Math.hypot(st.x * rect.width - worldX, st.y * rect.height - worldY);
      if (d < bestDist) {
        bestDist = d;
        closest = c;
      }
    }

    let hitSector: SectorId | null = null;
    let bestSecScore = 1.15;
    (Object.keys(SECTOR_GEO) as SectorId[]).forEach((id) => {
      const g = SECTOR_GEO[id];
      const normD = Math.hypot((nx - g.cx) / g.rx, (ny - g.cy) / g.ry);
      if (normD < bestSecScore) {
        bestSecScore = normD;
        hitSector = id;
      }
    });

    return { char: closest, sectorId: hitSector, localX: lx, localY: ly };
  }

  function handleCanvasMove(e: React.MouseEvent<HTMLCanvasElement>) {
    const hit = findHit(e.clientX, e.clientY);
    if (hit.char) {
      setHoveredChar({ char: hit.char, x: hit.localX, y: hit.localY });
    } else {
      setHoveredChar(null);
    }
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const hit = findHit(e.clientX, e.clientY);
    if (hit.char) {
      onSelectCharacter(hit.char.id);
      return;
    }
    if (hit.sectorId) {
      setSelectedSectorId((prev) => (prev === hit.sectorId ? null : hit.sectorId));
    }
  }

  const { era, step } = computeEraLabel(sim);
  const climate = getActiveClimate(sim);
  const recentTicker = sim.events.slice(0, 3);
  const inspectedSector = selectedSectorId ? sim.sectors[selectedSectorId] : null;
  const inspectedSectorChars = selectedSectorId
    ? aliveChars.filter((c) => c.sectorId === selectedSectorId)
    : [];

  return (
    <section className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden">
      {/* Barra Superior do Palco Vivo */}
      <div className="px-4 py-3 border-b border-[#ECEEF2] flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA]">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="text-[11px] font-medium text-[#596270]">Estagio da Civilizacao</div>
            <div className="font-display text-base font-semibold text-[#14181F] flex items-center gap-2">
              <span>{era}</span>
              <span className="text-xs font-mono-tabular text-[#0F5E6B]">({step}/5)</span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={`h-2 w-6 rounded-sm ${n <= step ? 'bg-[#0F5E6B]' : 'bg-[#E2E5E9]'}`}
              />
            ))}
          </div>

          <span className="text-xs text-[#475569]">
            Clima:{' '}
            <strong className="text-[#14181F]">
              {climate === 'frio_extremo'
                ? 'Inverno Rigoroso'
                : climate === 'seca_severa'
                ? 'Seca Severa'
                : climate === 'tempestades'
                ? 'Tempestades'
                : 'Estavel'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {playerAvatar && (
            <button
              type="button"
              onClick={() => setFollowAvatar((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                followAvatar
                  ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                  : 'border-[#D4D8DF] bg-white text-[#475569] hover:text-[#14181F]'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {followAvatar ? 'Foco no #101' : 'Localizar #101'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNames((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
              showNames
                ? 'border-[#0F5E6B] bg-[#F0F7F8] text-[#0F5E6B]'
                : 'border-[#D4D8DF] bg-white text-[#475569]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Rotulos
          </button>
          <button
            type="button"
            onClick={() => setShowWeather((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
              showWeather
                ? 'border-[#0F5E6B] bg-[#F0F7F8] text-[#0F5E6B]'
                : 'border-[#D4D8DF] bg-white text-[#475569]'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            Clima Visual
          </button>
        </div>
      </div>

      {/* Canvas Interativo da Ilha */}
      <div className="relative w-full h-[380px] sm:h-[450px] select-none bg-[#144B5E]">
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveredChar(null)}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
        />

        {/* Tooltip de Personagem no Hover */}
        {hoveredChar && (
          <div
            className="pointer-events-none absolute z-20 bg-[#14181F]/95 text-white rounded-lg px-3 py-2 text-xs shadow-lg max-w-[240px] space-y-0.5 border border-white/15"
            style={{
              left: Math.min(hoveredChar.x + 14, 540),
              top: Math.max(8, hoveredChar.y - 54),
            }}
          >
            <div className="font-semibold text-[#FCD34D]">
              {hoveredChar.char.name} (#{hoveredChar.char.slotNumber})
            </div>
            <div className="text-[11px] text-white/80">
              {hoveredChar.char.originRole} · {hoveredChar.char.age} anos
            </div>
            <div className="text-[11px] text-[#7DD3FC]">
              {ACTION_LABELS[hoveredChar.char.lastAction]}
            </div>
            <div className="text-[11px] font-mono-tabular text-white/75">
              Saude {Math.round(hoveredChar.char.needs.health)} · Comida {hoveredChar.char.foodStock}
            </div>
          </div>
        )}

        {/* Ticker de acontecimentos recentes sobre o canto inferior esquerdo */}
        {recentTicker.length > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-md space-y-1.5 hidden sm:block">
            {recentTicker.slice(0, 2).map((evt) => (
              <div
                key={evt.id}
                className="bg-[#14181F]/80 backdrop-blur-xs text-white px-3 py-1.5 rounded-lg text-[11px] border border-white/10 truncate"
              >
                <span className="font-mono-tabular text-[#7DD3FC] mr-1.5">
                  D{evt.day}/M{evt.month}
                </span>
                {evt.title}
              </div>
            ))}
          </div>
        )}

        {/* Legenda compacta no canto inferior direito */}
        <div className="pointer-events-none absolute bottom-3 right-3 bg-[#14181F]/80 backdrop-blur-xs text-white px-3 py-2 rounded-lg text-[11px] space-y-1 border border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#F97316]" /> Fogueira
            </span>
            <span className="inline-flex items-center gap-1">
              <Home className="w-3 h-3 text-[#D6B083]" /> Abrigos
            </span>
            <span className="inline-flex items-center gap-1">
              <Sprout className="w-3 h-3 text-[#84CC16]" /> Lavoura
            </span>
          </div>
          <div className="text-[10px] text-white/75">
            {isPlaying ? 'Clique em um boneco para inspecionar' : 'Clique em um setor ou habitante no mapa'}
          </div>
        </div>
      </div>

      {/* Inspetor Rapido do Setor Selecionado ou Resumo dos 5 Setores */}
      {inspectedSector ? (
        <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E5E9] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[#0F5E6B]">Setor Selecionado · </span>
              <span className="text-sm font-semibold text-[#14181F]">{inspectedSector.name}</span>
              <p className="text-xs text-[#596270]">{inspectedSector.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSectorId(null)}
              className="text-xs font-semibold text-[#596270] hover:text-[#14181F]"
            >
              Fechar setor
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono-tabular">
            <div className="bg-white border border-[#E2E5E9] rounded-lg p-2">
              <span className="text-[#596270] font-sans block text-[11px]">Habitantes</span>
              <span className="font-semibold text-[#14181F]">{inspectedSectorChars.length}</span>
            </div>
            <div className="bg-white border border-[#E2E5E9] rounded-lg p-2">
              <span className="text-[#596270] font-sans block text-[11px]">Comida (Finita+Renov)</span>
              <span className="font-semibold text-[#14181F]">
                {Math.round(inspectedSector.wildFoodFinite)} + {Math.round(inspectedSector.renewableFood)}
              </span>
            </div>
            <div className="bg-white border border-[#E2E5E9] rounded-lg p-2">
              <span className="text-[#596270] font-sans block text-[11px]">Agua Doce</span>
              <span className="font-semibold text-[#0F5E6B]">
                {inspectedSector.waterCapacity === 0 && inspectedSector.waterAvailable === 0
                  ? 'Sem fonte'
                  : Math.round(inspectedSector.waterAvailable)}
              </span>
            </div>
            <div className="bg-white border border-[#E2E5E9] rounded-lg p-2">
              <span className="text-[#596270] font-sans block text-[11px]">Pedra / Minerio</span>
              <span className="font-semibold text-[#14181F]">
                {Math.round(inspectedSector.stoneFinite)} / {Math.round(inspectedSector.oreFinite)}
              </span>
            </div>
            <div className="bg-white border border-[#E2E5E9] rounded-lg p-2">
              <span className="text-[#596270] font-sans block text-[11px]">Madeira / Ervas</span>
              <span className="font-semibold text-[#14181F]">
                {Math.round(inspectedSector.looseWoodFinite)} / {Math.round(inspectedSector.rareHerbsFinite)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {inspectedSector.controllingTribeId && (
              <span className="font-medium text-[#14181F]">
                Dominio territorial:{' '}
                <strong className="text-[#0F5E6B]">
                  {sim.tribes.find((t) => t.id === inspectedSector.controllingTribeId)?.name ?? 'Cla local'}
                </strong>
              </span>
            )}
            {sim.sectorConditions?.[inspectedSector.id] && (
              <span
                className={`font-medium ${
                  sim.sectorConditions[inspectedSector.id]!.polarity === 'bom'
                    ? 'text-[#2F6F4E]'
                    : 'text-[#B91C1C]'
                }`}
              >
                Ilha Viva: {sim.sectorConditions[inspectedSector.id]!.title} (
                {sim.sectorConditions[inspectedSector.id]!.remainingDays}d) —{' '}
                {sim.sectorConditions[inspectedSector.id]!.summary}
              </span>
            )}
          </div>

          {inspectedSectorChars.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="text-[#596270] inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Moradores agora:
              </span>
              {inspectedSectorChars.slice(0, 12).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCharacter(c.id)}
                  className="text-[#0F5E6B] hover:underline font-medium"
                >
                  {c.name.split(' ')[0]} (#{c.slotNumber})
                </button>
              ))}
              {inspectedSectorChars.length > 12 && (
                <span className="text-[#6B7280]">+{inspectedSectorChars.length - 12} outros</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEEF2] border-t border-[#ECEEF2]">
          {Object.values(sim.sectors).map((sector) => {
            const pop = aliveChars.filter((c) => c.sectorId === sector.id).length;
            const waterCritical = sector.waterCapacity === 0 && sector.waterAvailable === 0;
            const sectorFood = Math.round(sector.wildFoodFinite + sector.renewableFood);
            const pulse = sim.sectorConditions?.[sector.id];
            return (
              <button
                key={sector.id}
                type="button"
                onClick={() => setSelectedSectorId(sector.id)}
                className="p-3 text-left hover:bg-[#F8FAFC] transition-colors space-y-1"
              >
                <div className="text-xs font-semibold text-[#14181F] truncate">{sector.name}</div>
                <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                  <span className="text-[#0F5E6B] font-medium">{pop} vivos</span>
                  <span className="text-[#475569]">
                    C:{sectorFood} · {waterCritical ? 'Sem agua' : `A:${Math.round(sector.waterAvailable)}`}
                  </span>
                </div>
                {pulse && (
                  <div
                    className={`text-[10px] truncate ${
                      pulse.polarity === 'bom' ? 'text-[#2F6F4E]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {pulse.title}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
