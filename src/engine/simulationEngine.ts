import type {
  ActionType,
  ActiveRule,
  Character,
  CharacterCycleReport,
  ChronicleEvent,
  CultureProfile,
  IslandPresetId,
  MemoryEntry,
  PauseTier,
  PersonalityTraits,
  PlayerAvatarDraft,
  Sector,
  SectorId,
  SimulationState,
  Skills,
  StoryTone,
  TechId,
  TechnologyDiscovery,
  Tribe,
  YearlySnapshot,
  YearTrackerState,
} from '../types/simulation';
import { decideCharacterAction } from './decisionEngine';
import {
  ACTION_LABELS,
  classifyArchetype,
  createInitialSectors,
  FIRST_NAMES_F,
  FIRST_NAMES_M,
  ISLAND_PRESETS,
  LAST_NAMES,
  ORIGIN_ROLES,
  TECH_CATALOG,
  TRIBE_COLORS,
  TRIBE_NAMES,
} from './presets';
import { clamp, SeededRng } from './rng';
import {
  buildConflictStory,
  buildDeathStory,
  buildDepletionStory,
  buildDiscoveryStory,
  buildSectorTurmoilStory,
  buildTheftStory,
} from './storyGenerator';
import { createInitialChronicle, updateChronicleForDay } from './chronicleBuilder';

function makeId(prefix: string, rng: SeededRng): string {
  return `${prefix}_${Math.floor(rng.next() * 1e9).toString(36)}`;
}

function createEmptyTracker(chars: Character[]): YearTrackerState {
  const charActionCounts: Record<string, Partial<Record<ActionType, number>>> = {};
  const charHighlights: Record<string, string[]> = {};
  const charMinHealth: Record<string, number> = {};
  const charMaxHunger: Record<string, number> = {};
  const charCriticalDecision: Record<string, string> = {};

  for (const c of chars) {
    charActionCounts[c.id] = {};
    charHighlights[c.id] = [];
    charMinHealth[c.id] = c.needs.health;
    charMaxHunger[c.id] = c.needs.hunger;
    charCriticalDecision[c.id] = c.lastActionReason;
  }

  return {
    births: 0,
    deaths: 0,
    exiles: 0,
    thefts: 0,
    conflicts: 0,
    shares: 0,
    trades: 0,
    discoveries: 0,
    events: [],
    charActionCounts,
    charHighlights,
    charMinHealth,
    charMaxHunger,
    charCriticalDecision,
  };
}

function addMemory(char: Character, entry: MemoryEntry) {
  char.memories.unshift(entry);
  if (char.memories.length > 22) {
    char.memories.length = 22;
  }
}

function updateRelation(
  from: Character,
  targetId: string,
  trustDelta: number,
  affectionDelta: number,
  grudgeDelta: number,
  meta?: {
    grudgeOrigin?: string;
    conflictIncrement?: number;
    conflictDay?: number;
  }
) {
  const current = from.relationships[targetId] ?? {
    targetId,
    trust: 0,
    affection: 0,
    grudge: 0,
  };
  from.relationships[targetId] = {
    targetId,
    trust: clamp(current.trust + trustDelta, -100, 100),
    affection: clamp(current.affection + affectionDelta, -100, 100),
    grudge: clamp(current.grudge + grudgeDelta, 0, 100),
    grudgeOrigin: meta?.grudgeOrigin ?? current.grudgeOrigin,
    conflictCount: (current.conflictCount ?? 0) + (meta?.conflictIncrement ?? 0),
    lastConflictDay: meta?.conflictDay ?? current.lastConflictDay,
  };
}

function calculateGini(values: number[]): number {
  if (values.length <= 1) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return 0;
  let weighted = 0;
  for (let i = 0; i < sorted.length; i++) {
    weighted += (i + 1) * sorted[i];
  }
  const n = sorted.length;
  return clamp((2 * weighted) / (n * sum) - (n + 1) / n, 0, 1);
}

export function getFiniteReservesPercent(sectors: Record<SectorId, Sector>): number {
  let current = 0;
  let initial = 0;
  for (const s of Object.values(sectors)) {
    current += s.wildFoodFinite + s.looseWoodFinite + s.stoneFinite + s.oreFinite + s.rareHerbsFinite;
    initial += s.wildFoodInitial + s.looseWoodInitial + s.stoneInitial + s.oreInitial + s.rareHerbsInitial;
  }
  if (initial <= 0) return 0;
  return Math.round((current / initial) * 100);
}

function detectPoliticalRegime(state: SimulationState): string {
  const alive = state.characters.filter((c) => c.status === 'vivo');
  if (alive.length === 0) return 'Colapso Populacional';
  if (state.tribes.length === 0) return 'Estado Natural (Sem Tribos)';

  const hasHereditary = state.activeRules.some((r) => r.modifiers.societyModifiers.hereditaryLeadership);
  if (hasHereditary) return 'Lideranca Hereditaria';

  const hasCommunal = state.activeRules.some((r) => r.modifiers.societyModifiers.forcedEqualSharing);
  if (hasCommunal) return 'Comunidade Igualitaria';

  if (state.tribes.length === 1) {
    const leader = alive.find((c) => c.id === state.tribes[0].leaderId);
    if (leader && leader.traits.aggressiveness > 65 && leader.traits.empathy < 45) {
      return 'Autocracia Unificada';
    }
    return state.laws.length >= 2 ? 'Conselho Organizado' : 'Tribo Unificada';
  }
  return state.tribes.length >= 3 ? 'Fragmentacao em Clas' : 'Bipolaridade Tribal';
}

function updateCultureProfile(state: SimulationState, tracker: YearTrackerState): CultureProfile {
  const alive = state.characters.filter((c) => c.status === 'vivo');
  const pop = Math.max(1, alive.length);
  const avgEmpathy = alive.reduce((acc, c) => acc + c.traits.empathy, 0) / pop;
  const avgAgg = alive.reduce((acc, c) => acc + c.traits.aggressiveness, 0) / pop;

  const cooperationScore = clamp(
    Math.round(avgEmpathy * 0.65 + Math.min(35, (tracker.shares + tracker.trades) * 1.5)),
    5,
    98
  );
  const martialScore = clamp(
    Math.round(avgAgg * 0.55 + Math.min(45, (tracker.conflicts + tracker.thefts) * 2.5)),
    5,
    98
  );
  const innovationScore = clamp(Math.round(state.discoveries.length * 12 + 12), 5, 98);

  const values: string[] = [];
  if (cooperationScore >= 60) values.push('Ajuda Mutua');
  if (martialScore >= 55) values.push('Desconfianca e Forca');
  if (innovationScore >= 45) values.push('Engenho Tecnico');
  if (state.laws.length >= 1) values.push('Respeito a Normas');
  if (state.activeRules.some((r) => r.modifiers.societyModifiers.theftAllowed)) {
    values.push('Direito do Mais Forte');
  }
  if (values.length === 0) values.push('Sobrevivencia Pragmatica');

  let identityTitle = 'Sobrevivencia Pragmatica';
  let summary = 'A comunidade ainda equilibra necessidades basicas sem um codigo cultural dominante.';
  if (innovationScore >= 60 && cooperationScore >= 58) {
    identityTitle = 'Sociedade Inventiva e Solidaria';
    summary = 'Valoriza o conhecimento pratico, a partilha e a cooperacao entre geracoes.';
  } else if (martialScore >= 62) {
    identityTitle = 'Cultura Competitiva e Hostil';
    summary = 'Marcada por disputas de recursos, rancores persistentes e defesa armada de territorios.';
  } else if (cooperationScore >= 65) {
    identityTitle = 'Etica Comunitaria';
    summary = 'Grupos priorizam o sustento coletivo, familias estaveis e mediacao de conflitos.';
  } else if (innovationScore >= 52) {
    identityTitle = 'Fronteira Tecnica';
    summary = 'A pressao dos recursos finitos moldou uma populacao focada em ferramentas e oficios.';
  }

  return {
    identityTitle,
    summary,
    values,
    cooperationScore,
    martialScore,
    innovationScore,
  };
}

function generateRandomTraits(rng: SeededRng): PersonalityTraits {
  return {
    aggressiveness: rng.int(12, 92),
    empathy: rng.int(15, 95),
    ambition: rng.int(15, 94),
    courage: rng.int(18, 92),
    prudence: rng.int(14, 92),
    charisma: rng.int(15, 94),
  };
}

function generateSkillsForRole(role: string, rng: SeededRng): Skills {
  const base: Skills = {
    fishing: rng.int(14, 42),
    foraging: rng.int(18, 46),
    building: rng.int(14, 42),
    medicine: rng.int(10, 32),
    diplomacy: rng.int(14, 42),
  };
  if (role.includes('Pescador') || role.includes('Biologa') || role.includes('Mecanico')) {
    base.fishing = rng.int(64, 92);
  } else if (role.includes('Medica') || role.includes('Enfermeiro')) {
    base.medicine = rng.int(68, 95);
  } else if (role.includes('Engenheiro') || role.includes('Carpinteiro') || role.includes('Artesa')) {
    base.building = rng.int(66, 92);
  } else if (role.includes('Botanica') || role.includes('Agricultor') || role.includes('Guia')) {
    base.foraging = rng.int(66, 94);
  } else if (
    role.includes('Advogada') ||
    role.includes('Professor') ||
    role.includes('Sociologa') ||
    role.includes('Comerciante') ||
    role.includes('Economista')
  ) {
    base.diplomacy = rng.int(65, 92);
  }
  return base;
}

export function createCharacterFromDraft(
  draft: PlayerAvatarDraft,
  slotNumber: number,
  birthYear: number
): Character {
  return {
    id: `char_player_${slotNumber}`,
    slotNumber,
    isPlayerAvatar: true,
    name: draft.name.trim() || 'Viajante #101',
    age: clamp(draft.age, 18, 70),
    sex: draft.sex,
    originRole: draft.originRole.trim() || 'Estrategista Social',
    archetype: classifyArchetype(draft.traits),
    traits: { ...draft.traits },
    skills: { ...draft.skills },
    practiceXP: { survival: 0, fishing: 0, foraging: 0, building: 0, medicine: 0, craft: 0 },
    needs: { hunger: 18, thirst: 18, health: 100, energy: 95, fear: 8 },
    foodStock: 3,
    waterStock: 2,
    stoneStock: 0,
    oreStock: 0,
    shelterLevel: 0,
    sickDays: 0,
    infectedWith: null,
    sectorId: draft.sectorId,
    tribeId: null,
    status: 'vivo',
    causeOfDeath: null,
    deathYear: null,
    birthYear,
    generation: 1,
    parentIds: null,
    spouseId: null,
    childrenIds: [],
    lastAction: 'socialize',
    lastActionReason: 'Desembarcou na ilha com ficha criada pelo jogador.',
    actionStreak: 0,
    relationships: {},
    memories: [
      {
        year: Math.max(1, birthYear + 1),
        month: 1,
        day: 1,
        summary: 'Desembarcou na ilha com identidade criada pelo jogador.',
        impact: 'neutro',
      },
    ],
    cycleReports: [],
  };
}

export function createInitialSimulation(options?: {
  seed?: number;
  presetId?: IslandPresetId;
  initialCount?: number;
  label?: string;
  initialRules?: ActiveRule[];
  playerAvatar?: PlayerAvatarDraft | null;
}): SimulationState {
  const seed = options?.seed ?? Math.floor(Math.random() * 900000 + 100000);
  const rng = new SeededRng(seed);
  const presetId = options?.presetId ?? 'equilibrada';
  const count = options?.initialCount ?? 100;
  const sectorKeys: SectorId[] = ['praia', 'fonte', 'floresta', 'recifes', 'vale'];
  const usedNames = new Set<string>();
  const characters: Character[] = [];

  for (let i = 1; i <= count; i++) {
    const sex: 'M' | 'F' = rng.next() < 0.5 ? 'M' : 'F';
    let fullName = '';
    for (let tries = 0; tries < 10; tries++) {
      const first = rng.pick(sex === 'M' ? FIRST_NAMES_M : FIRST_NAMES_F);
      const last = rng.pick(LAST_NAMES);
      const candidate = `${first} ${last}`;
      if (!usedNames.has(candidate)) {
        fullName = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!fullName) fullName = `Naufrago #${i}`;

    const role = rng.pick(ORIGIN_ROLES);
    const traits = generateRandomTraits(rng);
    const skills = generateSkillsForRole(role, rng);
    const sectorId: SectorId = i <= 68 ? 'praia' : rng.pick(sectorKeys);

    characters.push({
      id: `char_${i}`,
      slotNumber: i,
      isPlayerAvatar: false,
      name: fullName,
      age: rng.int(19, 54),
      sex,
      originRole: role,
      archetype: classifyArchetype(traits),
      traits,
      skills,
      practiceXP: { survival: 0, fishing: 0, foraging: 0, building: 0, medicine: 0, craft: 0 },
      needs: {
        hunger: rng.int(14, 28),
        thirst: rng.int(12, 24),
        health: rng.int(86, 100),
        energy: rng.int(80, 100),
        fear: rng.int(6, 18),
      },
      foodStock: rng.int(2, 4),
      waterStock: rng.int(1, 2),
      stoneStock: 0,
      oreStock: 0,
      shelterLevel: 0,
      sickDays: 0,
      infectedWith: null,
      sectorId,
      tribeId: null,
      status: 'vivo',
      causeOfDeath: null,
      deathYear: null,
      birthYear: 0,
      generation: 1,
      parentIds: null,
      spouseId: null,
      childrenIds: [],
      lastAction: 'gather',
      lastActionReason: 'Acabou de alcancar a praia apos o naufragio.',
      actionStreak: 0,
      relationships: {},
      memories: [
        {
          year: 1,
          month: 1,
          day: 1,
          summary: `Chegou a ilha como ${role.toLowerCase()}.`,
          impact: 'neutro',
        },
      ],
      cycleReports: [],
    });
  }

  let playerAvatarId: string | null = null;
  let nextSlotNumber = count + 1;

  if (options?.playerAvatar) {
    const avatar = createCharacterFromDraft(options.playerAvatar, 101, 0);
    characters.push(avatar);
    playerAvatarId = avatar.id;
    nextSlotNumber = 102;
  }

  const preset = ISLAND_PRESETS[presetId];
  const initialRules: ActiveRule[] = [...(options?.initialRules ?? [])];

  if (preset.singleWater && !initialRules.some((r) => r.modifiers.worldModifiers.singleWaterSource)) {
    initialRules.push({
      id: 'preset_single_water',
      title: 'Fonte Unica de Agua',
      originalPrompt: 'Configuracao inicial: apenas uma fonte de agua potavel',
      category: 'ambiente',
      durationYears: null,
      remainingDays: null,
      appliedYear: 1,
      appliedByAI: false,
      explanation: 'Somente a Nascente Central possui agua doce natural.',
      modifiers: {
        worldModifiers: { singleWaterSource: true, waterRegenMultiplier: 0.78 },
        societyModifiers: {},
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    });
  }

  if (preset.initialClimate === 'frio_extremo') {
    initialRules.push({
      id: 'preset_cold',
      title: 'Clima Boreal Frio',
      originalPrompt: 'Configuracao inicial: ilha fria exigindo abrigos e fogo',
      category: 'ambiente',
      durationYears: null,
      remainingDays: null,
      appliedYear: 1,
      appliedByAI: false,
      explanation: 'Temperaturas baixas penalizam quem nao possui abrigo ou fogo.',
      modifiers: {
        worldModifiers: { climateSeverity: 'frio_extremo', foodRegenMultiplier: 0.72 },
        societyModifiers: {},
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    });
  }

  const sectors = createInitialSectors(presetId);

  const initialEvent: ChronicleEvent = {
    id: 'evt_arrival',
    day: 1,
    month: 1,
    year: 1,
    category: 'sobrevivencia',
    sectorId: 'praia',
    title: `Dia 1: Chegada dos ${characters.length} naufragos`,
    description: `${characters.length} adultos com profissoes e personalidades distintas desembarcam na Praia sem leis, ferramentas ou liderancas.`,
    narrativeStory: `Sob o ceu aberto do Dia 1, ${characters.length} sobreviventes pisam pela primeira vez na areia da ilha. Cada um carrega apenas sua profissao anterior, tracos proprios e poucas racoes — os recursos faceis da costa nao durarao para sempre.`,
    tone: 'empolgante',
    causalNote: `Cenario inicial: ${preset.name}.`,
    involvedIds: [],
    importance: 'alta',
    pauseTier: 'none',
  };

  const baseState: SimulationState = {
    id: makeId('sim', rng),
    label: options?.label ?? 'Realidade Principal',
    seed,
    rngState: rng.state,
    presetId,
    year: 1,
    month: 1,
    day: 1,
    totalDaysElapsed: 0,
    characters,
    sectors,
    tribes: [],
    laws: [],
    activeRules: initialRules,
    diseases: [],
    discoveries: [],
    culture: {
      identityTitle: 'Sobrevivencia Inicial',
      summary: 'Recem-chegados em busca de agua, alimentos e primeiros vinculos.',
      values: ['Sobrevivencia Pragmatica'],
      cooperationScore: 50,
      martialScore: 25,
      innovationScore: 10,
    },
    seenFirstMilestones: [],
    events: [initialEvent],
    yearlySnapshots: [],
    chapters: [],
    milestones: [],
    nextSlotNumber,
    playerAvatarId,
  };
  const initChronicle = createInitialChronicle(characters.length, baseState);
  baseState.chapters = initChronicle.chapters;
  baseState.milestones = initChronicle.milestones;
  return baseState;
}

export function injectPlayerAvatar(state: SimulationState, draft: PlayerAvatarDraft): SimulationState {
  const copy = structuredClone(state) as SimulationState;
  const existingIdx = copy.characters.findIndex((c) => c.isPlayerAvatar);
  if (existingIdx >= 0) {
    const old = copy.characters[existingIdx];
    copy.characters[existingIdx] = {
      ...old,
      name: draft.name.trim() || old.name,
      age: clamp(draft.age, 18, 75),
      sex: draft.sex,
      originRole: draft.originRole.trim() || old.originRole,
      traits: { ...draft.traits },
      skills: { ...draft.skills },
      archetype: classifyArchetype(draft.traits),
      sectorId: draft.sectorId,
    };
    return copy;
  }

  const avatar = createCharacterFromDraft(draft, 101, copy.year - 1);
  copy.characters.push(avatar);
  copy.playerAvatarId = avatar.id;
  copy.nextSlotNumber = Math.max(copy.nextSlotNumber, 102);
  copy.events.unshift({
    id: `evt_avatar_join_${Date.now()}`,
    day: copy.day,
    month: copy.month,
    year: copy.year,
    category: 'regra_divina',
    sectorId: draft.sectorId,
    title: `${avatar.name} (#101) desembarcou na ilha`,
    description: `Novo habitante criado pelo jogador chegou em ${copy.sectors[draft.sectorId].name} (${avatar.archetype}).`,
    narrativeStory: `${avatar.name} (#101), ${avatar.originRole.toLowerCase()} de perfil ${avatar.archetype}, juntou-se aos habitantes em ${copy.sectors[draft.sectorId].name}. A partir de agora, suas decisoes sao totalmente autonomas.`,
    tone: 'empolgante',
    causalNote: 'Entrada do personagem #101 na simulacao.',
    involvedIds: [avatar.id],
    importance: 'alta',
    pauseTier: 'none',
    isUserIntervention: true,
  });
  return copy;
}

export function applyRuleToSimulation(state: SimulationState, ruleData: Omit<ActiveRule, 'id'>): SimulationState {
  const copy = structuredClone(state) as SimulationState;
  const rng = new SeededRng(copy.rngState);
  const id = makeId('rule', rng);
  const rule: ActiveRule = { id, ...ruleData };
  copy.activeRules.push(rule);

  const wm = rule.modifiers.worldModifiers;
  if (wm.singleWaterSource) {
    for (const key of Object.keys(copy.sectors) as SectorId[]) {
      if (key !== 'fonte') {
        copy.sectors[key].waterAvailable = 0;
        copy.sectors[key].waterCapacity = 0;
        copy.sectors[key].waterRegenDaily = 0;
      }
    }
  }

  if (wm.shelterDamageRate && wm.shelterDamageRate > 0) {
    let damaged = 0;
    let injured = 0;
    for (const c of copy.characters) {
      if (c.status !== 'vivo') continue;
      if (c.shelterLevel > 0 && rng.next() < wm.shelterDamageRate) {
        c.shelterLevel = Math.max(0, c.shelterLevel - 1);
        damaged++;
      }
      if (rng.next() < wm.shelterDamageRate * 0.3) {
        c.needs.health = clamp(c.needs.health - rng.int(12, 34), 1, 100);
        c.needs.fear = clamp(c.needs.fear + 28, 0, 100);
        injured++;
        addMemory(c, {
          day: copy.day,
          month: copy.month,
          year: copy.year,
          summary: `Sofreu ferimentos durante ${rule.title}.`,
          impact: 'trauma',
        });
      }
    }
    copy.events.unshift({
      id: makeId('evt', rng),
      day: copy.day,
      month: copy.month,
      year: copy.year,
      category: 'catastrofe',
      title: `${rule.title}: impacto imediato`,
      description: `${damaged} abrigos destruidos ou danificados e ${injured} habitantes feridos.`,
      narrativeStory: `Um abalo subito atingiu a ilha com ${rule.title}. Estruturas cederam e ${injured} sobreviventes ficaram feridos, testando a solidariedade dos grupos.`,
      tone: 'dramatico',
      causalNote: rule.explanation,
      involvedIds: [],
      importance: 'alta',
      pauseTier: 'always',
      isUserIntervention: true,
    });
  }

  if (wm.diseaseOutbreak) {
    const d = wm.diseaseOutbreak;
    const alive = copy.characters.filter((c) => c.status === 'vivo');
    const pool =
      d.targetBias === 'praia'
        ? alive.filter((c) => c.sectorId === 'praia')
        : d.targetBias === 'idosos'
        ? alive.filter((c) => c.age >= 50)
        : alive;
    const candidates = pool.length > 0 ? pool : alive;
    const zeroCount = Math.min(3, candidates.length);
    for (let i = 0; i < zeroCount; i++) {
      const victim = rng.pick(candidates);
      victim.infectedWith = d.name;
      victim.sickDays = 1;
    }
    copy.diseases.push({
      id: makeId('dis', rng),
      name: d.name,
      contagiousness: d.contagiousness,
      lethality: d.lethality,
      targetBias: d.targetBias,
      activeCases: zeroCount,
      totalDeaths: 0,
      discoveredByIsland: false,
      startedYear: copy.year,
    });
  }

  if (rule.category === 'lei' || rule.category === 'economia' || rule.category === 'ritual') {
    copy.laws.push({
      id: `user_${id}`,
      title: rule.title,
      description: rule.explanation,
      proposedById: null,
      proposedByName: 'Ordem do Observador',
      yearEnacted: copy.year,
      isUserRule: true,
      ruleId: id,
    });
  }

  copy.events.unshift({
    id: makeId('evt', rng),
    day: copy.day,
    month: copy.month,
    year: copy.year,
    category: rule.category === 'catastrofe' ? 'catastrofe' : 'regra_divina',
    title: `Nova condicao aplicada: ${rule.title}`,
    description: rule.explanation,
    narrativeStory: `A realidade da ilha mudou no Dia ${copy.day} do Ano ${copy.year}: "${rule.title}". Os habitantes agora precisam adaptar suas escolhas ao novo cenario.`,
    tone: rule.category === 'catastrofe' ? 'dramatico' : 'tenso',
    causalNote: `Regra inserida pelo jogador: "${rule.originalPrompt}"`,
    involvedIds: [],
    importance: 'alta',
    pauseTier: 'none',
    isUserIntervention: true,
  });

  updateChronicleForDay(copy, [copy.events[0]]);
  copy.rngState = rng.state;
  return copy;
}

export function removeRuleFromSimulation(state: SimulationState, ruleId: string): SimulationState {
  const copy = structuredClone(state) as SimulationState;
  const target = copy.activeRules.find((r) => r.id === ruleId);
  copy.activeRules = copy.activeRules.filter((r) => r.id !== ruleId);
  copy.laws = copy.laws.filter((l) => l.ruleId !== ruleId);

  if (
    target?.modifiers.worldModifiers.singleWaterSource &&
    !copy.activeRules.some((r) => r.modifiers.worldModifiers.singleWaterSource)
  ) {
    const defaults = createInitialSectors(copy.presetId);
    for (const k of ['praia', 'floresta', 'vale'] as SectorId[]) {
      copy.sectors[k].waterCapacity = defaults[k].waterCapacity;
      copy.sectors[k].waterRegenDaily = defaults[k].waterRegenDaily;
      copy.sectors[k].waterAvailable = Math.round(defaults[k].waterCapacity * 0.5);
    }
  }
  return copy;
}

export function cloneSimulationForComparison(state: SimulationState, newLabel: string): SimulationState {
  const copy = structuredClone(state) as SimulationState;
  copy.id = `${state.id}_fork_${Date.now().toString(36)}`;
  copy.label = newLabel;
  return copy;
}

function getWorldClimateAndMultipliers(state: SimulationState) {
  let foodMult = 1;
  let waterMult = 1;
  let singleWater = false;
  let climate: 'normal' | 'frio_extremo' | 'seca_severa' | 'tempestades' = 'normal';

  for (const r of state.activeRules) {
    const wm = r.modifiers.worldModifiers;
    if (typeof wm.foodRegenMultiplier === 'number') foodMult *= wm.foodRegenMultiplier;
    if (typeof wm.waterRegenMultiplier === 'number') waterMult *= wm.waterRegenMultiplier;
    if (wm.singleWaterSource) singleWater = true;
    if (wm.climateSeverity && wm.climateSeverity !== 'normal') climate = wm.climateSeverity;
  }

  if (climate === 'normal' && (state.month === 6 || state.month === 7)) {
    foodMult *= 0.85;
  }

  return { foodMult, waterMult, singleWater, climate };
}

function registerEvent(
  state: SimulationState,
  tracker: YearTrackerState,
  evt: ChronicleEvent
): ChronicleEvent {
  let effectiveTier: PauseTier = evt.pauseTier;
  if (evt.milestoneKey) {
    if (state.seenFirstMilestones.includes(evt.milestoneKey)) {
      if (evt.pauseTier === 'first_only') {
        effectiveTier = 'none';
      }
    } else {
      state.seenFirstMilestones.push(evt.milestoneKey);
    }
  }
  const finalized = { ...evt, pauseTier: effectiveTier };
  tracker.events.push(finalized);
  return finalized;
}

function getKnownTechsForCharacter(state: SimulationState, char: Character): Set<TechId> {
  const set = new Set<TechId>();
  for (const d of state.discoveries) {
    if (d.knownIslandWide || d.discoveredById === char.id || (char.tribeId && d.knownByTribeIds.includes(char.tribeId))) {
      set.add(d.id);
    }
  }
  return set;
}

function checkNaturalDiscovery(
  state: SimulationState,
  char: Character,
  sector: Sector,
  tracker: YearTrackerState,
  rng: SeededRng
): ChronicleEvent | null {
  const known = getKnownTechsForCharacter(state, char);
  for (const spec of TECH_CATALOG) {
    if (state.discoveries.some((d) => d.id === spec.id)) continue;
    if (spec.requiredTech && !known.has(spec.requiredTech)) continue;

    // Verificacao fisica de materia-prima para ferramentas/metalurgia
    if (spec.id === 'ferramentas_pedra' && sector.stoneFinite <= 0 && char.stoneStock <= 0) continue;
    if (spec.id === 'metalurgia' && sector.oreFinite <= 0 && char.oreStock <= 0) continue;

    const xp = char.practiceXP[spec.xpField];
    if (xp < spec.xpThreshold) continue;

    const hasAffinity = spec.affinityRoles.some((r) => char.originRole.includes(r));
    // Probabilidade puramente natural baseada em oficio, ambicao e prudencia (sem trapaça na crise)
    const naturalChance =
      0.035 +
      (hasAffinity ? 0.065 : 0) +
      (char.traits.ambition + char.traits.prudence) / 2200;

    if (rng.next() < naturalChance) {
      const sharedWithTribe = char.traits.empathy >= 45 || !char.tribeId;
      const tech: TechnologyDiscovery = {
        id: spec.id,
        name: spec.name,
        description: spec.description,
        effectSummary: spec.effectSummary,
        discoveredById: char.id,
        discoveredByName: char.name,
        discoveredByRole: char.originRole,
        discoveredDay: state.day,
        discoveredMonth: state.month,
        discoveredYear: state.year,
        knownByTribeIds: char.tribeId ? [char.tribeId] : [],
        knownIslandWide: sharedWithTribe && !char.tribeId,
      };
      state.discoveries.push(tech);
      tracker.discoveries += 1;

      if (spec.id === 'armazem_poco') {
        sector.wellBuilt = true;
        sector.waterCapacity = Math.max(sector.waterCapacity, 60);
        sector.waterRegenDaily = Math.max(sector.waterRegenDaily, 5);
      }

      const { story, tone } = buildDiscoveryStory(char, tech, sector, sharedWithTribe);
      tracker.charHighlights[char.id]?.push(`Descobriu "${spec.name}" no Dia ${state.day}/${state.month} (Ano ${state.year}).`);
      addMemory(char, {
        day: state.day,
        month: state.month,
        year: state.year,
        summary: `Inventou ${spec.name} apos pratica como ${char.originRole.toLowerCase()}.`,
        impact: 'positivo',
      });

      return registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: state.day,
        month: state.month,
        year: state.year,
        category: 'tecnologia',
        sectorId: sector.id,
        title: `Descoberta: ${spec.name}`,
        description: `${char.name} (${char.originRole}) dominou ${spec.name} em ${sector.name}.`,
        narrativeStory: story,
        tone,
        causalNote: `Pratica acumulada em ${spec.xpField} (${Math.round(xp)}) + perfil tecnico.`,
        involvedIds: [char.id],
        importance: 'alta',
        pauseTier: 'always',
      });
    }
  }
  return null;
}

function simulateSingleDay(
  state: SimulationState,
  tracker: YearTrackerState,
  rng: SeededRng
): ChronicleEvent | null {
  const dayStartEventCount = tracker.events.length;
  const { foodMult, waterMult, singleWater, climate } = getWorldClimateAndMultipliers(state);
  let topPauseEvent: ChronicleEvent | null = null;
  const markPause = (e: ChronicleEvent | null) => {
    if (!e || e.pauseTier === 'none') return;
    if (!topPauseEvent || (topPauseEvent.pauseTier === 'first_only' && e.pauseTier === 'always')) {
      topPauseEvent = e;
    }
  };

  // 1. Regeneracao lenta do renovavel basico (teto primitivo)
  for (const sector of Object.values(state.sectors)) {
    const farmBonus = sector.id === 'vale' ? sector.farmPlotsDeveloped * 1.4 : 0;
    const regenFood = (sector.renewableFoodRegenDaily + farmBonus) * foodMult;
    sector.renewableFood = clamp(
      Math.round((sector.renewableFood + regenFood) * 10) / 10,
      0,
      sector.renewableFoodCapacity + sector.farmPlotsDeveloped * 12
    );

    if (singleWater && sector.id !== 'fonte' && !sector.wellBuilt) {
      sector.waterAvailable = 0;
    } else {
      sector.waterAvailable = clamp(
        Math.round(sector.waterAvailable + sector.waterRegenDaily * waterMult),
        0,
        sector.waterCapacity
      );
    }
  }

  const aliveChars = state.characters.filter((c) => c.status === 'vivo');
  if (aliveChars.length === 0) return null;

  const collectiveFear = aliveChars.reduce((acc, c) => acc + c.needs.fear, 0) / aliveChars.length;
  const forcedSharing = state.activeRules.some((r) => r.modifiers.societyModifiers.forcedEqualSharing);
  const hereditaryRule = state.activeRules.some((r) => r.modifiers.societyModifiers.hereditaryLeadership);
  const theftAllowed = state.activeRules.some((r) => r.modifiers.societyModifiers.theftAllowed);

  // Partilha mensal (no dia 1 de cada mes se ativa)
  if (forcedSharing && state.day === 1 && aliveChars.length > 1) {
    const totalFood = aliveChars.reduce((acc, c) => acc + c.foodStock, 0);
    const share = Math.floor(totalFood / aliveChars.length);
    for (const c of aliveChars) c.foodStock = share;
  }

  // Difusao gradual de tecnologias entre tribos vizinhas
  if (state.day % 10 === 0 && state.discoveries.length > 0) {
    for (const d of state.discoveries) {
      if (!d.knownIslandWide && d.knownByTribeIds.length > 0 && rng.next() < 0.08) {
        const otherTribe = state.tribes.find((t) => !d.knownByTribeIds.includes(t.id));
        if (otherTribe) d.knownByTribeIds.push(otherTribe.id);
        else d.knownIslandWide = true;
      }
    }
  }

  const shuffled = rng.shuffle(aliveChars);
  const bySector: Record<SectorId, Character[]> = {
    praia: [],
    fonte: [],
    floresta: [],
    recifes: [],
    vale: [],
  };
  for (const c of shuffled) bySector[c.sectorId].push(c);

  const daySectorConflicts: Record<SectorId, ChronicleEvent[]> = {
    praia: [],
    fonte: [],
    floresta: [],
    recifes: [],
    vale: [],
  };

  for (const char of shuffled) {
    if (char.status !== 'vivo') continue;
    const knownTechs = getKnownTechsForCharacter(state, char);
    const hasFire = knownTechs.has('fogueira');
    const hasWarehouse = knownTechs.has('armazem_poco');
    const maxFoodCap = hasWarehouse ? 26 : 14;

    // Decaimento gradual de rancor antigo a cada 3 dias sem novos conflitos
    if (state.day % 3 === 0) {
      for (const rel of Object.values(char.relationships)) {
        if (rel.grudge > 0 && state.totalDaysElapsed - (rel.lastConflictDay ?? -999) >= 6) {
          rel.grudge = Math.max(0, rel.grudge - 2);
          if (rel.grudge <= 4) {
            delete rel.grudgeOrigin;
          }
        }
      }
    }

    // Metabolismo diario realista
    char.needs.hunger = clamp(char.needs.hunger + (hasFire ? 11 : 14), 0, 100);
    char.needs.thirst = clamp(char.needs.thirst + 16, 0, 100);
    char.needs.energy = clamp(char.needs.energy - 10, 0, 100);
    char.needs.fear = clamp(char.needs.fear - 2, 0, 100);

    if (char.needs.hunger >= 40 && char.foodStock > 0) {
      char.foodStock -= 1;
      char.needs.hunger = clamp(char.needs.hunger - 52, 0, 100);
    }
    if (char.needs.thirst >= 40 && char.waterStock > 0) {
      char.waterStock -= 1;
      char.needs.thirst = clamp(char.needs.thirst - 56, 0, 100);
    }

    if (climate === 'frio_extremo' && char.shelterLevel === 0 && !hasFire) {
      char.needs.health = clamp(char.needs.health - 4, 0, 100);
    }

    // Doenca
    if (char.infectedWith) {
      const dis = state.diseases.find((d) => d.name === char.infectedWith);
      char.sickDays += 1;
      const dmg = dis ? Math.max(1, Math.round(dis.lethality * 14)) : 3;
      char.needs.health = clamp(char.needs.health - dmg, 0, 100);

      if (dis && rng.next() < dis.contagiousness * 0.14) {
        const peers = bySector[char.sectorId].filter((p) => p.id !== char.id && !p.infectedWith && p.status === 'vivo');
        if (peers.length > 0) {
          const target = rng.pick(peers);
          target.infectedWith = dis.name;
          target.sickDays = 1;
          dis.activeCases += 1;
        }
      }
      if (char.sickDays >= 18 && rng.next() < 0.12 + char.needs.health / 400) {
        char.infectedWith = null;
        char.sickDays = 0;
        if (dis) dis.activeCases = Math.max(0, dis.activeCases - 1);
      }
    }

    if (char.needs.hunger >= 98) char.needs.health = clamp(char.needs.health - 14, 0, 100);
    if (char.needs.thirst >= 98) char.needs.health = clamp(char.needs.health - 18, 0, 100);

    if (char.needs.health <= 0) {
      char.status = 'morto';
      char.deathYear = state.year;
      char.causeOfDeath = char.infectedWith
        ? `Complicacoes de ${char.infectedWith}`
        : char.needs.thirst >= 90
        ? 'Desidratacao severa'
        : char.needs.hunger >= 90
        ? 'Inanicao por escassez de alimentos'
        : climate === 'frio_extremo' && char.shelterLevel === 0
        ? 'Hipotermia sem abrigo'
        : 'Exaustao fisica';
      tracker.deaths += 1;
      if (char.infectedWith) {
        const dis = state.diseases.find((d) => d.name === char.infectedWith);
        if (dis) {
          dis.totalDeaths += 1;
          dis.activeCases = Math.max(0, dis.activeCases - 1);
        }
      }
      tracker.charHighlights[char.id]?.push(`Faleceu no Dia ${state.day}/${state.month} (Ano ${state.year}): ${char.causeOfDeath}.`);
      const { story, tone } = buildDeathStory(
        char,
        state.sectors[char.sectorId],
        char.causeOfDeath,
        state.day,
        state.month,
        state.year
      );
      markPause(
        registerEvent(state, tracker, {
          id: makeId('evt', rng),
          day: state.day,
          month: state.month,
          year: state.year,
          category: 'sobrevivencia',
          sectorId: char.sectorId,
          title: `${char.name}${char.isPlayerAvatar ? ' (#101)' : ''} morreu`,
          description: `Faleceu aos ${char.age} anos em ${state.sectors[char.sectorId].name}.`,
          narrativeStory: story,
          tone,
          causalNote: char.causeOfDeath,
          involvedIds: [char.id],
          importance: 'alta',
          pauseTier: 'always',
        })
      );
      continue;
    }

    const tribe = char.tribeId ? state.tribes.find((tr) => tr.id === char.tribeId) ?? null : null;
    const sector = state.sectors[char.sectorId];
    const decision = decideCharacterAction(
      {
        char,
        sector,
        allSectors: state.sectors,
        localChars: bySector[char.sectorId],
        tribe,
        laws: state.laws,
        activeRules: state.activeRules,
        knownTechs,
        collectiveFear,
        climateSeverity: climate,
        totalDays: state.totalDaysElapsed,
      },
      rng
    );

    if (char.lastAction === decision.action) char.actionStreak += 1;
    else char.actionStreak = 1;
    char.lastAction = decision.action;
    char.lastActionReason = decision.reason;

    const counts = tracker.charActionCounts[char.id] ?? (tracker.charActionCounts[char.id] = {});
    counts[decision.action] = (counts[decision.action] ?? 0) + 1;
    tracker.charMinHealth[char.id] = Math.min(tracker.charMinHealth[char.id] ?? 100, char.needs.health);
    tracker.charMaxHunger[char.id] = Math.max(tracker.charMaxHunger[char.id] ?? 0, char.needs.hunger);
    if (
      decision.action === 'steal' ||
      decision.action === 'attack' ||
      decision.action === 'rebel' ||
      decision.action === 'propose_law' ||
      char.needs.hunger > 75
    ) {
      tracker.charCriticalDecision[char.id] = decision.reason;
    }

    if (decision.targetSectorId && decision.targetSectorId !== char.sectorId) {
      char.sectorId = decision.targetSectorId;
    }
    const activeSector = state.sectors[char.sectorId];
    const hasStoneTools = knownTechs.has('ferramentas_pedra');
    const hasMetal = knownTechs.has('metalurgia');
    const toolBonus = hasMetal ? 2 : hasStoneTools ? 1 : 0;

    switch (decision.action) {
      case 'fetch_water': {
        if (activeSector.waterAvailable > 0 || (activeSector.wellBuilt && activeSector.id !== 'recifes')) {
          const got = activeSector.waterAvailable > 0 ? Math.min(2, activeSector.waterAvailable) : 1;
          activeSector.waterAvailable = Math.max(0, activeSector.waterAvailable - got);
          char.waterStock = Math.min(5, char.waterStock + Math.max(0, got - 1));
          char.needs.thirst = clamp(char.needs.thirst - 62, 0, 100);
          char.practiceXP.survival += 0.35;
        }
        break;
      }
      case 'gather': {
        const prevFinite = activeSector.wildFoodFinite;
        let taken = 0;
        if (activeSector.wildFoodFinite > 0) {
          taken = Math.min(1 + toolBonus, activeSector.wildFoodFinite);
          activeSector.wildFoodFinite -= taken;
          if (prevFinite > 0 && activeSector.wildFoodFinite === 0) {
            const { story, tone } = buildDepletionStory(activeSector, 'frutas e raizes silvestres', state.year);
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'economia',
                sectorId: activeSector.id,
                title: `Esgotamento de coleta em ${activeSector.name}`,
                description: `Os alimentos silvestres faceis de ${activeSector.name} acabaram.`,
                narrativeStory: story,
                tone,
                causalNote: 'Consumo continuo esgotou a reserva finita superficial do setor.',
                involvedIds: [],
                importance: 'alta',
                pauseTier: 'always',
              })
            );
          }
        } else if (activeSector.renewableFood >= 1) {
          taken = 1;
          activeSector.renewableFood -= 1;
        }
        if (taken > 0) {
          char.foodStock = Math.min(maxFoodCap, char.foodStock + taken);
          char.skills.foraging = clamp(char.skills.foraging + 0.18, 0, 100);
          const roleMult =
            char.originRole.includes('Botanica') || char.originRole.includes('Agricultor') ? 1.45 : 1.0;
          char.practiceXP.foraging += 0.65 * roleMult;
          char.practiceXP.survival += 0.45;
          if (char.needs.hunger > 45 && char.foodStock > 0) {
            char.foodStock--;
            char.needs.hunger = clamp(char.needs.hunger - 46, 0, 100);
          }
        }
        break;
      }
      case 'fish': {
        const hasNet = knownTechs.has('rede_pesca');
        let taken = 0;
        if (hasNet) {
          taken = rng.next() < 0.65 + char.skills.fishing / 200 ? 3 : 2;
        } else if (activeSector.wildFoodFinite > 0) {
          taken = Math.min(2, activeSector.wildFoodFinite);
          activeSector.wildFoodFinite -= taken;
        } else if (activeSector.renewableFood >= 1) {
          taken = rng.next() < 0.55 + char.skills.fishing / 220 ? 1 : 0;
          activeSector.renewableFood = Math.max(0, activeSector.renewableFood - taken);
        }
        if (taken > 0) {
          char.foodStock = Math.min(maxFoodCap, char.foodStock + taken);
          char.skills.fishing = clamp(char.skills.fishing + 0.22, 0, 100);
          const roleMult =
            char.originRole.includes('Pescador') || char.originRole.includes('Biologa') ? 1.45 : 1.0;
          char.practiceXP.fishing += 0.8 * roleMult;
          char.practiceXP.survival += 0.35;
          if (char.needs.hunger > 45 && char.foodStock > 0) {
            char.foodStock--;
            char.needs.hunger = clamp(char.needs.hunger - 48, 0, 100);
          }
        }
        break;
      }
      case 'farm': {
        if (knownTechs.has('agricultura')) {
          if (activeSector.id === 'vale' && activeSector.farmPlotsDeveloped < 12 && rng.next() < 0.12) {
            activeSector.farmPlotsDeveloped += 1;
          }
          const harvest = rng.next() < 0.65 + char.skills.foraging / 200 ? 3 : 2;
          char.foodStock = Math.min(maxFoodCap, char.foodStock + harvest);
          char.skills.foraging = clamp(char.skills.foraging + 0.2, 0, 100);
          char.practiceXP.foraging += 0.6;
        }
        break;
      }
      case 'hunt': {
        const success = rng.next() < 0.35 + (char.traits.courage + char.skills.foraging) / 260;
        if (success && activeSector.wildFoodFinite + activeSector.renewableFood >= 1) {
          const taken = activeSector.wildFoodFinite >= 2 ? 2 : 1;
          if (activeSector.wildFoodFinite >= taken) activeSector.wildFoodFinite -= taken;
          else activeSector.renewableFood = Math.max(0, activeSector.renewableFood - taken);
          char.foodStock = Math.min(maxFoodCap, char.foodStock + taken + toolBonus);
          char.practiceXP.survival += 0.65;
        } else if (!success && rng.next() < 0.12) {
          char.needs.health = clamp(char.needs.health - 12, 1, 100);
          tracker.charHighlights[char.id]?.push(`Feriu-se em cacada no Dia ${state.day}/${state.month}.`);
        }
        break;
      }
      case 'mine_stone': {
        if (activeSector.stoneFinite > 0) {
          activeSector.stoneFinite -= 1;
          char.stoneStock = Math.min(8, char.stoneStock + 1);
          char.practiceXP.craft += 0.9;
        } else if (activeSector.oreFinite > 0) {
          activeSector.oreFinite -= 1;
          char.oreStock = Math.min(8, char.oreStock + 1);
          char.practiceXP.craft += 1.0;
        }
        break;
      }
      case 'experiment': {
        const role = char.originRole;
        if (role.includes('Botanica') || role.includes('Agricultor')) char.practiceXP.foraging += 1.3;
        else if (role.includes('Medica') || role.includes('Enfermeiro')) char.practiceXP.medicine += 1.3;
        else if (role.includes('Engenheiro') || role.includes('Carpinteiro')) char.practiceXP.building += 1.3;
        else if (role.includes('Pescador') || role.includes('Biologa')) char.practiceXP.fishing += 1.3;
        else char.practiceXP.craft += 1.1;
        char.practiceXP.survival += 0.7;
        markPause(checkNaturalDiscovery(state, char, activeSector, tracker, rng));
        break;
      }
      case 'build_shelter': {
        const woodCost = knownTechs.has('abrigo_solido') ? 1 : 2;
        if (activeSector.looseWoodFinite >= woodCost && char.shelterLevel < 3) {
          activeSector.looseWoodFinite -= woodCost;
          char.shelterLevel += 1;
          char.skills.building = clamp(char.skills.building + 0.8, 0, 100);
          char.practiceXP.building += 1.2;
          tracker.charHighlights[char.id]?.push(`Construiu abrigo nivel ${char.shelterLevel}.`);
          if (!state.seenFirstMilestones.includes('first_shelter')) {
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'sobrevivencia',
                sectorId: activeSector.id,
                title: `Primeiro abrigo erguido na ilha`,
                description: `${char.name} construiu o primeiro abrigo estruturado em ${activeSector.name}.`,
                narrativeStory: `Com madeira solta recolhida em ${activeSector.name}, ${char.name} levantou o primeiro abrigo da ilha — marcando a transicao da sobrevivencia improvisada para moradia fixa.`,
                tone: 'empolgante',
                causalNote: decision.reason,
                involvedIds: [char.id],
                importance: 'media',
                pauseTier: 'first_only',
                milestoneKey: 'first_shelter',
              })
            );
          }
        }
        break;
      }
      case 'treat_sick': {
        const target = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (target) {
          const isMedic = char.originRole.includes('Medica') || char.originRole.includes('Enfermeiro');
          const herbBonus = knownTechs.has('ervas_medicinais') ? 14 : 0;
          // Sinergia profissao + personalidade: medico ambicioso e sem empatia cobra comida de estranhos!
          const sameTribe = char.tribeId && char.tribeId === target.tribeId;
          if (isMedic && char.traits.empathy < 45 && char.traits.ambition >= 60 && !sameTribe && target.foodStock > 0) {
            target.foodStock -= 1;
            char.foodStock = Math.min(maxFoodCap, char.foodStock + 1);
          }
          target.needs.health = clamp(target.needs.health + 12 + char.skills.medicine * 0.16 + herbBonus, 0, 100);
          char.practiceXP.medicine += isMedic ? 1.5 : 0.8;
          if (target.infectedWith && rng.next() < 0.25 + char.skills.medicine / 200 + (knownTechs.has('ervas_medicinais') ? 0.25 : 0)) {
            const dis = state.diseases.find((d) => d.name === target.infectedWith);
            if (dis) {
              dis.activeCases = Math.max(0, dis.activeCases - 1);
              dis.discoveredByIsland = true;
            }
            target.infectedWith = null;
            target.sickDays = 0;
            tracker.charHighlights[char.id]?.push(`Curou ${target.name} de doenca.`);
          }
          updateRelation(target, char.id, 14, 10, -8);
        }
        break;
      }
      case 'trade': {
        const partner = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (partner) {
          if (char.stoneStock > 0 && partner.foodStock >= 2) {
            char.stoneStock -= 1;
            partner.stoneStock += 1;
            partner.foodStock -= 1;
            char.foodStock = Math.min(maxFoodCap, char.foodStock + 1);
            tracker.trades += 1;
            updateRelation(char, partner.id, 6, 4, 0);
            updateRelation(partner, char.id, 6, 4, 0);
          } else if (char.foodStock >= 3 && partner.stoneStock > 0) {
            char.foodStock -= 1;
            partner.foodStock += 1;
            partner.stoneStock -= 1;
            char.stoneStock += 1;
            tracker.trades += 1;
          }
        }
        break;
      }
      case 'share_food': {
        const target = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (target && char.foodStock > 0) {
          char.foodStock -= 1;
          target.foodStock += 1;
          target.needs.hunger = clamp(target.needs.hunger - 30, 0, 100);
          updateRelation(target, char.id, 12, 10, -8);
          updateRelation(char, target.id, 6, 6, 0);
          tracker.shares += 1;
          addMemory(target, {
            day: state.day,
            month: state.month,
            year: state.year,
            summary: `${char.name} dividiu alimentos em momento dificil.`,
            impact: 'positivo',
            relatedCharacterId: char.id,
          });
        }
        break;
      }
      case 'steal': {
        const target = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (target && target.foodStock > 0) {
          target.foodStock -= 1;
          char.foodStock = Math.min(maxFoodCap, char.foodStock + 1);
          char.needs.hunger = clamp(char.needs.hunger - 40, 0, 100);
          tracker.thefts += 1;
          updateRelation(
            target,
            char.id,
            theftAllowed ? -16 : -36,
            -22,
            theftAllowed ? 16 : 36,
            { grudgeOrigin: `furto de comida no D${state.day}/M${state.month}` }
          );
          target.needs.fear = clamp(target.needs.fear + 16, 0, 100);
          addMemory(target, {
            day: state.day,
            month: state.month,
            year: state.year,
            summary: `${char.name} furtou seus suprimentos em ${activeSector.name}.`,
            impact: 'negativo',
            relatedCharacterId: char.id,
          });
          tracker.charHighlights[char.id]?.push(`Furtou suprimentos de ${target.name}.`);
          tracker.charHighlights[target.id]?.push(`Foi furtado por ${char.name}.`);

          const isFirst = !state.seenFirstMilestones.includes('first_theft');
          if (isFirst || char.isPlayerAvatar || target.isPlayerAvatar) {
            const { story, tone } = buildTheftStory(
              char,
              target,
              activeSector,
              theftAllowed,
              isFirst,
              activeSector.wildFoodFinite <= 15
            );
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'conflito',
                sectorId: activeSector.id,
                title: isFirst
                  ? `Primeiro furto da ilha: ${char.name} contra ${target.name}`
                  : `${char.name} furtou alimentos de ${target.name}`,
                description: theftAllowed
                  ? 'O furto ocorreu sem punicao legal.'
                  : 'O furto abalou a confianca entre os sobreviventes.',
                narrativeStory: story,
                tone,
                causalNote: decision.reason,
                involvedIds: [char.id, target.id],
                importance: 'alta',
                pauseTier: isFirst ? 'first_only' : char.isPlayerAvatar || target.isPlayerAvatar ? 'always' : 'none',
                milestoneKey: isFirst ? 'first_theft' : undefined,
              })
            );
          }
        }
        break;
      }
      case 'attack': {
        const target = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (target) {
          tracker.conflicts += 1;
          const relBefore = char.relationships[target.id];
          const nextConflictCount =
            Math.max(relBefore?.conflictCount ?? 0, target.relationships[char.id]?.conflictCount ?? 0) + 1;
          const originReason =
            relBefore?.grudgeOrigin ?? `disputa por recursos e espaco em ${activeSector.name}`;

          const metalBoost = hasMetal ? 18 : 0;
          const attackerPower =
            char.traits.aggressiveness * 0.5 + char.traits.courage * 0.5 + metalBoost + rng.int(0, 28);
          const defenderPower = target.traits.aggressiveness * 0.4 + target.traits.courage * 0.5 + rng.int(0, 28);
          const won = attackerPower >= defenderPower;

          if (won) {
            target.needs.health = clamp(target.needs.health - rng.int(16, 30), 0, 100);
            target.needs.fear = clamp(target.needs.fear + 26, 0, 100);
            // Atacante descarrega parte do rancor; defensor guarda ressentimento com cooldown de 8 dias
            updateRelation(char, target.id, -8, -8, -28, {
              conflictIncrement: 1,
              conflictDay: state.totalDaysElapsed,
            });
            updateRelation(target, char.id, -38, -28, 22, {
              grudgeOrigin:
                target.relationships[char.id]?.grudgeOrigin ??
                `agressao sofrida em ${activeSector.name} no D${state.day}/M${state.month}`,
              conflictIncrement: 1,
              conflictDay: state.totalDaysElapsed,
            });
            if (target.foodStock > 0) {
              target.foodStock -= 1;
              char.foodStock = Math.min(maxFoodCap, char.foodStock + 1);
            }
          } else {
            char.needs.health = clamp(char.needs.health - rng.int(12, 24), 0, 100);
            char.needs.fear = clamp(char.needs.fear + 18, 0, 100);
            updateRelation(char, target.id, -18, -14, -18, {
              conflictIncrement: 1,
              conflictDay: state.totalDaysElapsed,
            });
            updateRelation(target, char.id, -22, -16, 16, {
              grudgeOrigin:
                target.relationships[char.id]?.grudgeOrigin ??
                `tentativa de ataque em ${activeSector.name} no D${state.day}/M${state.month}`,
              conflictIncrement: 1,
              conflictDay: state.totalDaysElapsed,
            });
          }

          // Consequencia real: apos 2+ embates, o perdedor ferido/amedrontado pode migrar para outro setor
          const loser = won ? target : char;
          const winner = won ? char : target;
          let loserFledTo: string | null = null;
          if (nextConflictCount >= 2 && (loser.needs.health < 72 || loser.needs.fear > 42)) {
            const calmer = Object.values(state.sectors)
              .filter((s) => s.id !== activeSector.id && s.wildFoodFinite + s.renewableFood > 6)
              .sort((a, b) => bySector[a.id].length - bySector[b.id].length)[0];
            if (calmer) {
              loser.sectorId = calmer.id;
              loserFledTo = calmer.name;
              addMemory(loser, {
                day: state.day,
                month: state.month,
                year: state.year,
                summary: `Deixou ${activeSector.name} rumo a ${calmer.name} apos ${nextConflictCount}º confronto com ${winner.name}.`,
                impact: 'negativo',
                relatedCharacterId: winner.id,
              });
              tracker.charHighlights[loser.id]?.push(`Migrou para ${calmer.name} fugindo da rivalidade com ${winner.name}.`);
            }
          }

          const hasAntiViolenceLaw = state.laws.some(
            (l) => l.id.includes('nao_agressao') || l.id.includes('anti_furto')
          );
          const differentTribes = Boolean(char.tribeId && target.tribeId && char.tribeId !== target.tribeId);
          const isFirst = !state.seenFirstMilestones.includes('first_conflict');

          const title = isFirst
            ? `Primeiro confronto violento: ${char.name} x ${target.name}`
            : nextConflictCount >= 3
            ? `Rivalidade (${nextConflictCount}º embate): ${char.name} x ${target.name}`
            : nextConflictCount === 2
            ? `Revanche em ${activeSector.name}: ${char.name} x ${target.name}`
            : `Confronto em ${activeSector.name}: ${char.name} x ${target.name}`;

          const { story, tone } = buildConflictStory(
            char,
            target,
            activeSector,
            won,
            isFirst,
            nextConflictCount,
            originReason,
            { hasAntiViolenceLaw, differentTribes, loserFledTo }
          );

          const registered = registerEvent(state, tracker, {
            id: makeId('evt', rng),
            day: state.day,
            month: state.month,
            year: state.year,
            category: 'conflito',
            sectorId: activeSector.id,
            title,
            description: `Disputa motivada por ${originReason}.`,
            narrativeStory: story,
            tone,
            causalNote: originReason,
            involvedIds: [char.id, target.id],
            importance: 'alta',
            pauseTier: 'always',
            milestoneKey: isFirst ? 'first_conflict' : undefined,
          });
          daySectorConflicts[activeSector.id].push(registered);
          markPause(registered);
        }
        break;
      }
      case 'socialize': {
        const peers = bySector[char.sectorId].filter((p) => p.id !== char.id && p.status === 'vivo');
        if (peers.length > 0) {
          const partner = rng.pick(peers);
          const compatibility =
            100 -
            Math.abs(char.traits.empathy - partner.traits.empathy) * 0.5 -
            Math.abs(char.traits.aggressiveness - partner.traits.aggressiveness) * 0.4;
          const boost = compatibility > 55 ? 8 : 3;
          updateRelation(char, partner.id, boost, boost, -2);
          updateRelation(partner, char.id, boost, boost, -2);
          char.skills.diplomacy = clamp(char.skills.diplomacy + 0.18, 0, 100);

          const trust = char.relationships[partner.id]?.trust ?? 0;
          if (!char.tribeId && !partner.tribeId && trust >= 22 && state.tribes.length < 7 && rng.next() < 0.12) {
            const tIdx = state.tribes.length;
            const newLeader =
              char.traits.charisma + char.traits.ambition >= partner.traits.charisma + partner.traits.ambition
                ? char
                : partner;
            const newTribe: Tribe = {
              id: makeId('tribe', rng),
              name: TRIBE_NAMES[tIdx % TRIBE_NAMES.length],
              color: TRIBE_COLORS[tIdx % TRIBE_COLORS.length],
              leaderId: newLeader.id,
              homeSectorId: activeSector.id,
              memberIds: [char.id, partner.id],
              communalFood: 0,
              foundedYear: state.year,
              governance: newLeader.traits.empathy >= 60 ? 'cooperativa' : 'lider_forte',
            };
            char.tribeId = newTribe.id;
            partner.tribeId = newTribe.id;
            state.tribes.push(newTribe);
            tracker.charHighlights[char.id]?.push(`Fundou a tribo ${newTribe.name}.`);
            const isFirst = !state.seenFirstMilestones.includes('first_tribe');
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'politica',
                sectorId: activeSector.id,
                title: isFirst ? `Primeira tribo fundada: ${newTribe.name}` : `Fundacao de ${newTribe.name}`,
                description: `${char.name} e ${partner.name} uniram forcas sob lideranca de ${newLeader.name}.`,
                narrativeStory: `A confianca construida entre ${char.name} e ${partner.name} virou organizacao politica em ${activeSector.name}: nasce a tribo ${newTribe.name}, guiada por ${newLeader.name}.`,
                tone: 'empolgante',
                causalNote: 'Confianca mutua acumulada levou a formacao de grupo organizado.',
                involvedIds: [char.id, partner.id],
                importance: 'alta',
                pauseTier: isFirst ? 'first_only' : 'none',
                milestoneKey: isFirst ? 'first_tribe' : undefined,
              })
            );
          } else if (char.tribeId && !partner.tribeId && trust >= 15 && rng.next() < 0.18) {
            const existingTribe = state.tribes.find((tr) => tr.id === char.tribeId);
            if (existingTribe && existingTribe.memberIds.length < 36) {
              partner.tribeId = existingTribe.id;
              existingTribe.memberIds.push(partner.id);
            }
          }
        }
        break;
      }
      case 'propose_law': {
        if (!state.laws.some((l) => l.id === 'emergent_nao_agressao')) {
          const newLaw = {
            id: 'emergent_nao_agressao',
            title: 'Pacto de Nao-Agressao e Ordem',
            description: 'Proibe furtos e ataques entre habitantes sob pena de perda de apoio social.',
            proposedById: char.id,
            proposedByName: char.name,
            yearEnacted: state.year,
            isUserRule: false,
          };
          state.laws.push(newLaw);
          tracker.charHighlights[char.id]?.push(`Articulou e aprovou o ${newLaw.title}.`);
          markPause(
            registerEvent(state, tracker, {
              id: makeId('evt', rng),
              day: state.day,
              month: state.month,
              year: state.year,
              category: 'politica',
              sectorId: activeSector.id,
              title: `Primeira lei espontanea: ${newLaw.title}`,
              description: `${char.name} convenceu a comunidade a adotar regras contra violencia e furto.`,
              narrativeStory: `Diante do medo crescente de novos ataques, ${char.name} reuniu os sobreviventes e propos o "${newLaw.title}" — a primeira lei nascida espontaneamente da sociedade.`,
              tone: 'empolgante',
              causalNote: decision.reason,
              involvedIds: [char.id],
              importance: 'alta',
              pauseTier: 'always',
            })
          );
        }
        break;
      }
      case 'rebel': {
        const leader = state.characters.find((c) => c.id === decision.targetId && c.status === 'vivo');
        if (tribe && leader && !hereditaryRule) {
          const challengerScore = char.traits.charisma + char.traits.ambition + rng.int(0, 25);
          const leaderScore = leader.traits.charisma + leader.traits.courage + rng.int(0, 25);
          if (challengerScore > leaderScore) {
            tribe.leaderId = char.id;
            updateRelation(leader, char.id, -40, -35, 55);
            tracker.charHighlights[char.id]?.push(`Assumiu lideranca de ${tribe.name}.`);
            tracker.charHighlights[leader.id]?.push(`Perdeu comando de ${tribe.name} para ${char.name}.`);
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'politica',
                sectorId: activeSector.id,
                title: `Golpe de lideranca em ${tribe.name}`,
                description: `${char.name} contestou ${leader.name} e assumiu o comando da tribo.`,
                narrativeStory: `Insatisfeito com os rumos de ${tribe.name}, ${char.name} desafiou abertamente a autoridade de ${leader.name} e conquistou o apoio da maioria.`,
                tone: 'dramatico',
                causalNote: decision.reason,
                involvedIds: [char.id, leader.id],
                importance: 'alta',
                pauseTier: 'always',
              })
            );
          }
        }
        break;
      }
      case 'rest': {
        char.needs.energy = clamp(char.needs.energy + 34, 0, 100);
        char.needs.health = clamp(char.needs.health + 3 + char.shelterLevel * 2, 0, 100);
        break;
      }
    }

    // Chance natural de descoberta tambem ao praticar oficios com alta XP (apenas a cada 3 dias para leveza)
    if (state.day % 3 === 0 && decision.action !== 'experiment') {
      markPause(checkNaturalDiscovery(state, char, activeSector, tracker, rng));
    }
  }

  // Consolidar tumultos quando 3+ confrontos acontecem no mesmo setor no mesmo dia
  for (const sectorId of Object.keys(daySectorConflicts) as SectorId[]) {
    const list = daySectorConflicts[sectorId];
    if (list.length >= 3) {
      const removeIds = new Set(list.map((e) => e.id));
      tracker.events = tracker.events.filter((e) => !removeIds.has(e.id));

      const involvedUnique = Array.from(new Set(list.flatMap((e) => e.involvedIds))).slice(0, 8);
      const sec = state.sectors[sectorId];
      const causeSummary =
        bySector[sectorId].length >= 25
          ? `superlotacao (${bySector[sectorId].length} pessoas) e disputa por espaco e agua`
          : sec.wildFoodFinite <= 10
          ? 'escassez aguda de alimentos no setor'
          : 'acumulo de furtos e rixas recentes';

      const { story, tone } = buildSectorTurmoilStory(
        sec,
        involvedUnique.length,
        causeSummary,
        state.day,
        state.month,
        state.year
      );

      const consolidated = registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: state.day,
        month: state.month,
        year: state.year,
        category: 'conflito',
        sectorId,
        title: `Tumulto em ${sec.name}: ${list.length} confrontos no dia`,
        description: `${involvedUnique.length} habitantes entraram em choque devido a ${causeSummary}.`,
        narrativeStory: story,
        tone,
        causalNote: causeSummary,
        involvedIds: involvedUnique,
        importance: 'alta',
        pauseTier: 'always',
      });

      if (!topPauseEvent || removeIds.has(topPauseEvent.id)) {
        topPauseEvent = consolidated;
      }
    }
  }

  // Casamentos e nascimentos checados a cada 5 dias para consistencia de ritmo
  if (state.day % 5 === 0) {
    const fertileFemales = state.characters.filter(
      (c) =>
        c.status === 'vivo' &&
        c.sex === 'F' &&
        c.age >= 19 &&
        c.age <= 42 &&
        c.needs.health >= 55 &&
        c.needs.hunger < 65 &&
        c.childrenIds.length < 4
    );

    for (const female of fertileFemales) {
      if (state.characters.filter((c) => c.status === 'vivo').length >= 220) break;

      if (!female.spouseId && rng.next() < 0.012) {
        const candidates = state.characters.filter(
          (m) =>
            m.status === 'vivo' &&
            m.sex === 'M' &&
            m.age >= 19 &&
            m.age <= 52 &&
            !m.spouseId &&
            m.id !== female.id &&
            m.sectorId === female.sectorId &&
            (female.relationships[m.id]?.trust ?? 0) >= 8
        );
        if (candidates.length > 0) {
          const male = rng.pick(candidates);
          female.spouseId = male.id;
          male.spouseId = female.id;
          updateRelation(female, male.id, 25, 35, -20);
          updateRelation(male, female.id, 25, 35, -20);
          tracker.charHighlights[female.id]?.push(`Formou familia com ${male.name}.`);
          tracker.charHighlights[male.id]?.push(`Formou familia com ${female.name}.`);
          const isFirst = !state.seenFirstMilestones.includes('first_marriage');
          if (isFirst || female.isPlayerAvatar || male.isPlayerAvatar) {
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'familia',
                sectorId: female.sectorId,
                title: isFirst ? `Primeira familia formada na ilha` : `Uniao: ${female.name} e ${male.name}`,
                description: `${female.name} e ${male.name} firmaram uniao familiar estavel.`,
                narrativeStory: `Em meio as incertezas da ilha, ${female.name} e ${male.name} decidiram unir suas vidas e reservas em ${state.sectors[female.sectorId].name}.`,
                tone: 'empolgante',
                causalNote: 'Confianca mutua e seguranca basica permitiram constituir familia.',
                involvedIds: [female.id, male.id],
                importance: 'media',
                pauseTier: isFirst ? 'first_only' : female.isPlayerAvatar || male.isPlayerAvatar ? 'always' : 'none',
                milestoneKey: isFirst ? 'first_marriage' : undefined,
              })
            );
          }
        }
      }

      if (female.spouseId && rng.next() < 0.0065) {
        const father = state.characters.find((c) => c.id === female.spouseId && c.status === 'vivo');
        if (father) {
          const childSex: 'M' | 'F' = rng.next() < 0.5 ? 'M' : 'F';
          const firstName = rng.pick(childSex === 'M' ? FIRST_NAMES_M : FIRST_NAMES_F);
          const lastName =
            father.name.split(' ').slice(1).join(' ') || female.name.split(' ').slice(1).join(' ') || 'da Ilha';
          const inherit = (a: number, b: number) => clamp(Math.round((a + b) / 2 + rng.int(-12, 12)), 5, 98);
          const childTraits: PersonalityTraits = {
            aggressiveness: inherit(female.traits.aggressiveness, father.traits.aggressiveness),
            empathy: inherit(female.traits.empathy, father.traits.empathy),
            ambition: inherit(female.traits.ambition, father.traits.ambition),
            courage: inherit(female.traits.courage, father.traits.courage),
            prudence: inherit(female.traits.prudence, father.traits.prudence),
            charisma: inherit(female.traits.charisma, father.traits.charisma),
          };
          const slot = state.nextSlotNumber++;
          const childId = `char_${slot}`;
          const child: Character = {
            id: childId,
            slotNumber: slot,
            isPlayerAvatar: false,
            name: `${firstName} ${lastName}`,
            age: 0,
            sex: childSex,
            originRole: 'Nascido na Ilha',
            archetype: classifyArchetype(childTraits),
            traits: childTraits,
            skills: {
              fishing: rng.int(5, 18),
              foraging: rng.int(8, 22),
              building: rng.int(5, 15),
              medicine: rng.int(5, 15),
              diplomacy: rng.int(8, 20),
            },
            practiceXP: { survival: 0, fishing: 0, foraging: 0, building: 0, medicine: 0, craft: 0 },
            needs: { hunger: 18, thirst: 18, health: 95, energy: 92, fear: 4 },
            foodStock: 1,
            waterStock: 1,
            stoneStock: 0,
            oreStock: 0,
            shelterLevel: Math.max(female.shelterLevel, father.shelterLevel),
            sickDays: 0,
            infectedWith: null,
            sectorId: female.sectorId,
            tribeId: female.tribeId ?? father.tribeId,
            status: 'vivo',
            causeOfDeath: null,
            deathYear: null,
            birthYear: state.year,
            generation: Math.max(female.generation, father.generation) + 1,
            parentIds: [father.id, female.id],
            spouseId: null,
            childrenIds: [],
            lastAction: 'socialize',
            lastActionReason: 'Recem-nascido sob cuidados dos pais.',
            actionStreak: 0,
            relationships: {
              [female.id]: { targetId: female.id, trust: 70, affection: 80, grudge: 0 },
              [father.id]: { targetId: father.id, trust: 70, affection: 80, grudge: 0 },
            },
            memories: [
              {
                day: state.day,
                month: state.month,
                year: state.year,
                summary: `Nasceu como filho(a) de ${female.name} e ${father.name}.`,
                impact: 'positivo',
              },
            ],
            cycleReports: [],
          };
          state.characters.push(child);
          female.childrenIds.push(child.id);
          father.childrenIds.push(child.id);
          tracker.births += 1;
          tracker.charActionCounts[child.id] = { socialize: 1 };
          tracker.charHighlights[child.id] = [`Nasceu no Dia ${state.day}/${state.month} (G${child.generation}).`];
          tracker.charMinHealth[child.id] = child.needs.health;
          tracker.charMaxHunger[child.id] = child.needs.hunger;
          tracker.charCriticalDecision[child.id] = child.lastActionReason;

          tracker.charHighlights[female.id]?.push(`Teve um filho(a): ${child.name}.`);
          tracker.charHighlights[father.id]?.push(`Tornou-se pai de ${child.name}.`);

          if (female.tribeId) {
            const tr = state.tribes.find((t) => t.id === female.tribeId);
            if (tr) tr.memberIds.push(child.id);
          }

          const isFirst = !state.seenFirstMilestones.includes('first_birth');
          if (isFirst || female.isPlayerAvatar || father.isPlayerAvatar) {
            markPause(
              registerEvent(state, tracker, {
                id: makeId('evt', rng),
                day: state.day,
                month: state.month,
                year: state.year,
                category: 'familia',
                sectorId: child.sectorId,
                title: isFirst
                  ? `Primeiro nascimento da ilha: ${child.name}`
                  : `Nascimento de ${child.name} (G${child.generation})`,
                description: `Filho(a) de ${female.name} e ${father.name} herdou combinacao de tracos dos pais.`,
                narrativeStory: `Choro de vida nova em ${state.sectors[child.sectorId].name}! ${child.name} nasce como representante da Geracao ${child.generation}, trazendo uma mistura genetica da personalidade de ${female.name} e ${father.name}.`,
                tone: 'empolgante',
                causalNote: `Heranca: Empatia ${childTraits.empathy}, Ambicao ${childTraits.ambition}.`,
                involvedIds: [child.id, female.id, father.id],
                importance: 'alta',
                pauseTier: isFirst ? 'first_only' : female.isPlayerAvatar || father.isPlayerAvatar ? 'always' : 'none',
                milestoneKey: isFirst ? 'first_birth' : undefined,
              })
            );
          }
        }
      }
    }
  }

  // Expirar regras temporarias por dias
  const expiredIds: string[] = [];
  for (const r of state.activeRules) {
    if (r.remainingDays !== null) {
      r.remainingDays -= 1;
      if (r.remainingDays <= 0) expiredIds.push(r.id);
    }
  }
  if (expiredIds.length > 0) {
    for (const id of expiredIds) {
      const exp = state.activeRules.find((r) => r.id === id);
      if (exp) {
        registerEvent(state, tracker, {
          id: makeId('evt', rng),
          day: state.day,
          month: state.month,
          year: state.year,
          category: 'regra_divina',
          title: `Fim da condicao: ${exp.title}`,
          description: 'O periodo desta regra ou evento climatico chegou ao fim.',
          narrativeStory: `Apos cumprir sua duracao prevista, "${exp.title}" encerra-se na ilha, permitindo que a comunidade tente se reerguer.`,
          tone: 'dramatico',
          causalNote: 'Termino automatico de duracao.',
          involvedIds: [],
          importance: 'media',
          pauseTier: 'none',
        });
      }
    }
    state.activeRules = state.activeRules.filter((r) => !expiredIds.includes(r.id));
  }

  // Atualizar cultura mensalmente
  if (state.day === 30) {
    state.culture = updateCultureProfile(state, tracker);
  }

  // Atualizar Livro de Cronicas da Ilha com os fatos reais do dia
  const dayEvents = tracker.events.slice(dayStartEventCount);
  updateChronicleForDay(state, dayEvents);

  return topPauseEvent;
}

function finalizeYear(state: SimulationState, tracker: YearTrackerState, rng: SeededRng) {
  for (const c of state.characters) {
    if (c.status !== 'vivo') continue;
    c.age += 1;
    if (c.age >= 68 && rng.next() < (c.age - 65) * 0.038) {
      c.status = 'morto';
      c.deathYear = state.year;
      c.causeOfDeath = 'Causas naturais / idade avancada';
      tracker.deaths += 1;
      tracker.charHighlights[c.id]?.push(`Faleceu aos ${c.age} anos por causas naturais.`);
      const { story, tone } = buildDeathStory(c, state.sectors[c.sectorId], c.causeOfDeath, 30, 12, state.year);
      registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: 30,
        month: 12,
        year: state.year,
        category: 'sobrevivencia',
        sectorId: c.sectorId,
        title: `${c.name}${c.isPlayerAvatar ? ' (#101)' : ''} faleceu por idade`,
        description: `Faleceu aos ${c.age} anos por causas naturais.`,
        narrativeStory: story,
        tone,
        causalNote: c.causeOfDeath,
        involvedIds: [c.id],
        importance: 'alta',
        pauseTier: 'always',
      });
    }
  }

  // Gatilhos anuais das regras
  for (const rule of state.activeRules) {
    const trig = rule.modifiers.annualTrigger;
    if (!trig || trig.type === 'none') continue;
    const aliveAdults = state.characters.filter((c) => c.status === 'vivo' && c.age >= 16);
    if (aliveAdults.length < trig.minPopulation) continue;

    if (trig.type === 'exile_poorest') {
      const victim = [...aliveAdults].sort((a, b) => a.foodStock - b.foodStock || a.needs.health - b.needs.health)[0];
      victim.status = 'exilado';
      victim.deathYear = state.year;
      victim.causeOfDeath = `Exilado pela regra "${rule.title}" (menor reserva de alimento)`;
      tracker.exiles += 1;
      tracker.charHighlights[victim.id]?.push(`Foi exilado no fim do Ano ${state.year} (reserva ${victim.foodStock}).`);
      registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: 30,
        month: 12,
        year: state.year,
        category: 'regra_divina',
        sectorId: victim.sectorId,
        title: `${victim.name}${victim.isPlayerAvatar ? ' (#101)' : ''} foi exilado`,
        description: `Expulso no ritual anual com reserva de ${victim.foodStock} un. de comida.`,
        narrativeStory: `Ao soar o encerramento do Ano ${state.year}, a regra implacavel escolheu ${victim.name}, o habitante com menos comida guardada, para o exilio definitivo da ilha.`,
        tone: 'triste',
        causalNote: trig.description || rule.explanation,
        involvedIds: [victim.id],
        importance: 'alta',
        pauseTier: 'always',
        isUserIntervention: true,
      });
    } else if (trig.type === 'exile_weakest') {
      const victim = [...aliveAdults].sort((a, b) => a.needs.health - b.needs.health)[0];
      victim.status = 'exilado';
      victim.deathYear = state.year;
      victim.causeOfDeath = `Exilado pela regra "${rule.title}" (menor saude)`;
      tracker.exiles += 1;
      registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: 30,
        month: 12,
        year: state.year,
        category: 'regra_divina',
        title: `${victim.name} foi exilado por fragilidade`,
        description: `Expulso com saude em ${Math.round(victim.needs.health)}/100.`,
        narrativeStory: `Com saude fragilizada em ${Math.round(victim.needs.health)}/100, ${victim.name} nao resistiu a selecao anual e foi banido da comunidade.`,
        tone: 'triste',
        causalNote: trig.description || rule.explanation,
        involvedIds: [victim.id],
        importance: 'alta',
        pauseTier: 'always',
        isUserIntervention: true,
      });
    } else if (trig.type === 'tax_richest') {
      const sorted = [...aliveAdults].sort((a, b) => b.foodStock - a.foodStock);
      const richest = sorted[0];
      const poorest = sorted[sorted.length - 1];
      if (richest && poorest && richest.id !== poorest.id && richest.foodStock >= 2) {
        const tax = Math.ceil(richest.foodStock * 0.4);
        richest.foodStock -= tax;
        poorest.foodStock += tax;
        registerEvent(state, tracker, {
          id: makeId('evt', rng),
          day: 30,
          month: 12,
          year: state.year,
          category: 'regra_divina',
          title: 'Tributo anual redistribuido',
          description: `${richest.name} transferiu ${tax} reservas para ${poorest.name}.`,
          narrativeStory: `No fechamento do Ano ${state.year}, o excedente de ${richest.name} aliviou a escassez de ${poorest.name} por forca da lei tributaria.`,
          tone: 'dramatico',
          causalNote: trig.description || rule.explanation,
          involvedIds: [richest.id, poorest.id],
          importance: 'media',
          pauseTier: 'none',
          isUserIntervention: true,
        });
      }
    } else if (trig.type === 'sacrifice_oldest') {
      const victim = [...aliveAdults].sort((a, b) => b.age - a.age)[0];
      victim.status = 'morto';
      victim.deathYear = state.year;
      victim.causeOfDeath = `Sacrificio ritual pela regra "${rule.title}"`;
      tracker.deaths += 1;
      registerEvent(state, tracker, {
        id: makeId('evt', rng),
        day: 30,
        month: 12,
        year: state.year,
        category: 'regra_divina',
        title: `Ritual anual: ${victim.name} foi sacrificado`,
        description: `Habitante mais idoso (${victim.age} anos) encerrado pela regra vigente.`,
        narrativeStory: `Sob o peso do ritual anual, ${victim.name}, aos ${victim.age} anos, despediu-se da ilha para cumprir a norma imposta.`,
        tone: 'triste',
        causalNote: trig.description || rule.explanation,
        involvedIds: [victim.id],
        importance: 'alta',
        pauseTier: 'always',
        isUserIntervention: true,
      });
    } else if (trig.type === 'grant_food_aid') {
      for (const c of aliveAdults) c.foodStock += 2;
    }
  }

  // Limpar tribos e sucessao
  const hereditaryRule = state.activeRules.some((r) => r.modifiers.societyModifiers.hereditaryLeadership);
  for (const tribe of state.tribes) {
    tribe.memberIds = tribe.memberIds.filter((id) => {
      const c = state.characters.find((x) => x.id === id);
      return c && c.status === 'vivo';
    });
    const currentLeader = state.characters.find((c) => c.id === tribe.leaderId && c.status === 'vivo');
    if (!currentLeader && tribe.memberIds.length > 0) {
      const members = state.characters.filter((c) => tribe.memberIds.includes(c.id));
      let nextLeader = members[0];
      if (hereditaryRule && tribe.leaderId) {
        const oldLeader = state.characters.find((c) => c.id === tribe.leaderId);
        const childSuccessor = members.find((m) => oldLeader?.childrenIds.includes(m.id));
        if (childSuccessor) nextLeader = childSuccessor;
      } else {
        nextLeader = [...members].sort(
          (a, b) => b.traits.charisma + b.traits.ambition - (a.traits.charisma + a.traits.ambition)
        )[0];
      }
      tribe.leaderId = nextLeader.id;
    }
  }
  state.tribes = state.tribes.filter((t) => t.memberIds.length >= 2);

  // Relatorios individuais por ciclo
  for (const char of state.characters) {
    if (char.status !== 'vivo' && char.deathYear !== state.year) continue;
    const counts = tracker.charActionCounts[char.id] ?? {};
    const total = Object.values(counts).reduce((acc, v) => acc + (v ?? 0), 0);
    const topRoutines = Object.entries(counts)
      .filter(([, count]) => (count ?? 0) > 0)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
      .slice(0, 3)
      .map(([action, count]) => ({
        action: action as ActionType,
        label: ACTION_LABELS[action as ActionType],
        percentage: total > 0 ? Math.round(((count ?? 0) / total) * 100) : 0,
      }));

    const minH = Math.round(tracker.charMinHealth[char.id] ?? char.needs.health);
    const maxHung = Math.round(tracker.charMaxHunger[char.id] ?? char.needs.hunger);
    const tribe = state.tribes.find((t) => t.id === char.tribeId);

    let conditionSummary = 'Ano estavel sem ameacas graves.';
    if (char.status === 'morto') {
      conditionSummary = `Faleceu no Ano ${state.year} (${char.causeOfDeath}).`;
    } else if (char.status === 'exilado') {
      conditionSummary = `Exilado no Ano ${state.year} (${char.causeOfDeath}).`;
    } else if (minH < 45) {
      conditionSummary = `Ano critico: saude caiu ate ${minH}/100 e fome atingiu ${maxHung}/100.`;
    } else if (maxHung > 72) {
      conditionSummary = `Enfrentou escassez severa (pico de fome ${maxHung}/100), mas resistiu.`;
    } else if (char.foodStock >= 5) {
      conditionSummary = `Ano prospero: acumulou ${char.foodStock} de comida e saude em ${Math.round(char.needs.health)}/100.`;
    }

    const report: CharacterCycleReport = {
      year: state.year,
      ageAtYear: char.age,
      sectorId: char.sectorId,
      tribeName: tribe?.name ?? null,
      topRoutines,
      conditionSummary,
      criticalDecision: tracker.charCriticalDecision[char.id] || char.lastActionReason,
      highlights: (tracker.charHighlights[char.id] ?? []).slice(0, 4),
      foodStockEnd: char.foodStock,
      healthEnd: Math.round(char.needs.health),
      statusAtEnd: char.status,
    };
    char.cycleReports.unshift(report);
    if (char.cycleReports.length > 60) char.cycleReports.length = 60;
  }

  // Relatorio Anual Geral da Ilha
  const alive = state.characters.filter((c) => c.status === 'vivo');
  const adults = alive.filter((c) => c.age >= 18 && c.age < 60).length;
  const children = alive.filter((c) => c.age < 18).length;
  const elders = alive.filter((c) => c.age >= 60).length;
  const totalFood =
    Object.values(state.sectors).reduce((acc, s) => acc + Math.round(s.wildFoodFinite + s.renewableFood), 0) +
    alive.reduce((acc, c) => acc + c.foodStock, 0);
  const totalWater = Object.values(state.sectors).reduce((acc, s) => acc + s.waterAvailable, 0);
  const finiteReservesPct = getFiniteReservesPercent(state.sectors);
  const gini = calculateGini(alive.map((c) => c.foodStock + c.shelterLevel * 2 + c.stoneStock));
  const regime = detectPoliticalRegime(state);
  const { climate } = getWorldClimateAndMultipliers(state);
  state.culture = updateCultureProfile(state, tracker);

  const prioritizedEvents = [...tracker.events]
    .sort((a, b) => (a.importance === 'alta' ? -1 : 1) - (b.importance === 'alta' ? -1 : 1))
    .slice(0, 14);

  let headline = `Ano ${state.year}: ${alive.length} habitantes sob ${regime.toLowerCase()}.`;
  if (alive.length === 0) {
    headline = `Ano ${state.year}: Colapso total — nenhum habitante sobreviveu.`;
  } else if (tracker.discoveries > 0) {
    headline = `Ano ${state.year}: Avanco tecnico com ${tracker.discoveries} nova(s) descoberta(s) e ${alive.length} vivos.`;
  } else if (tracker.deaths > tracker.births + 5) {
    headline = `Ano ${state.year}: Crise severa deixou ${tracker.deaths} mortos; populacao caiu para ${alive.length}.`;
  } else if (tracker.conflicts >= 4 || tracker.thefts >= 6) {
    headline = `Ano ${state.year}: Tensao social elevada (${tracker.thefts} furtos e ${tracker.conflicts} conflitos).`;
  } else if (tracker.births >= 3) {
    headline = `Ano ${state.year}: Expansao geracional com ${tracker.births} nascimentos.`;
  }

  const snapshot: YearlySnapshot = {
    year: state.year,
    populationAlive: alive.length,
    adults,
    children,
    elders,
    birthsThisYear: tracker.births,
    deathsThisYear: tracker.deaths,
    exilesThisYear: tracker.exiles,
    totalFood,
    totalWater,
    finiteReservesPct,
    theftsThisYear: tracker.thefts,
    conflictsThisYear: tracker.conflicts,
    sharesThisYear: tracker.shares,
    tradesThisYear: tracker.trades,
    discoveriesThisYear: tracker.discoveries,
    giniInequality: Number(gini.toFixed(2)),
    politicalRegime: regime,
    tribeCount: state.tribes.length,
    activeDiseases: state.diseases.filter((d) => d.activeCases > 0).length,
    climate,
    headline,
    events: prioritizedEvents,
  };

  state.yearlySnapshots.unshift(snapshot);
  state.events = [...prioritizedEvents, ...state.events].slice(0, 260);
}

function stepCalendarOneDay(copy: SimulationState, tracker: YearTrackerState, rng: SeededRng): YearTrackerState {
  copy.totalDaysElapsed += 1;
  if (copy.day === 30) {
    if (copy.month === 12) {
      finalizeYear(copy, tracker, rng);
      copy.year += 1;
      copy.month = 1;
      copy.day = 1;
      return createEmptyTracker(copy.characters);
    } else {
      copy.month += 1;
      copy.day = 1;
    }
  } else {
    copy.day += 1;
  }
  return tracker;
}

export function advanceSimulationDays(state: SimulationState, daysToAdvance: number): SimulationState {
  const copy = structuredClone(state) as SimulationState;
  const rng = new SeededRng(copy.rngState);
  let tracker: YearTrackerState = copy.currentYearTracker ?? createEmptyTracker(copy.characters);
  const liveStepEvents: ChronicleEvent[] = [];

  for (let i = 0; i < daysToAdvance; i++) {
    const alive = copy.characters.some((c) => c.status === 'vivo');
    if (!alive) break;

    const prevCount = tracker.events.length;
    simulateSingleDay(copy, tracker, rng);
    if (tracker.events.length > prevCount) {
      liveStepEvents.push(...tracker.events.slice(prevCount));
    }
    tracker = stepCalendarOneDay(copy, tracker, rng);
  }

  copy.currentYearTracker = tracker;
  if (daysToAdvance < 360 && liveStepEvents.length > 0) {
    const seen = new Set(copy.events.map((e) => e.id));
    const fresh = liveStepEvents.reverse().filter((e) => !seen.has(e.id)).slice(0, 12);
    copy.events = [...fresh, ...copy.events].slice(0, 260);
  }
  copy.rngState = rng.state;
  return copy;
}

export function advanceSimulationUntilEvent(
  state: SimulationState,
  maxDays = 30
): { nextState: SimulationState; pausedEvent: ChronicleEvent | null } {
  const copy = structuredClone(state) as SimulationState;
  const rng = new SeededRng(copy.rngState);
  let tracker: YearTrackerState = copy.currentYearTracker ?? createEmptyTracker(copy.characters);
  let pausedEvent: ChronicleEvent | null = null;
  const liveStepEvents: ChronicleEvent[] = [];

  for (let i = 0; i < maxDays; i++) {
    const alive = copy.characters.some((c) => c.status === 'vivo');
    if (!alive) break;

    const prevCount = tracker.events.length;
    const hit = simulateSingleDay(copy, tracker, rng);
    if (tracker.events.length > prevCount) {
      liveStepEvents.push(...tracker.events.slice(prevCount));
    }
    tracker = stepCalendarOneDay(copy, tracker, rng);

    if (hit && hit.pauseTier !== 'none') {
      pausedEvent = hit;
      break;
    }
  }

  copy.currentYearTracker = tracker;
  if (liveStepEvents.length > 0) {
    const seen = new Set(copy.events.map((e) => e.id));
    const fresh = liveStepEvents.reverse().filter((e) => !seen.has(e.id)).slice(0, 12);
    copy.events = [...fresh, ...copy.events].slice(0, 260);
  }
  copy.rngState = rng.state;
  return { nextState: copy, pausedEvent };
}
