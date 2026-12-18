export type SectorId = 'praia' | 'fonte' | 'floresta' | 'recifes' | 'vale';

export type TechId =
  | 'fogueira'
  | 'abrigo_solido'
  | 'ferramentas_pedra'
  | 'rede_pesca'
  | 'agricultura'
  | 'ervas_medicinais'
  | 'armazem_poco'
  | 'metalurgia';

export type ActionType =
  | 'fish'
  | 'gather'
  | 'hunt'
  | 'fetch_water'
  | 'build_shelter'
  | 'farm'
  | 'mine_stone'
  | 'experiment'
  | 'trade'
  | 'share_food'
  | 'steal'
  | 'attack'
  | 'assassinate'
  | 'clan_war'
  | 'treat_sick'
  | 'socialize'
  | 'propose_law'
  | 'rebel'
  | 'explore_nature'
  | 'solo_impulse'
  | 'rest';

export type PersonalityTraits = {
  aggressiveness: number; // 0-100: confronto, roubo, violencia
  empathy: number; // 0-100: partilha, cuidado, cooperacao
  ambition: number; // 0-100: lideranca, estoque, contestacao
  courage: number; // 0-100: risco, caca, rebeliao
  prudence: number; // 0-100: planejamento longo prazo, poupar
  charisma: number; // 0-100: convencer, formar tribos, influencia
};

export type Skills = {
  fishing: number; // 0-100
  foraging: number; // 0-100
  building: number; // 0-100
  medicine: number; // 0-100
  diplomacy: number; // 0-100
};

export type PracticeXP = {
  survival: number;
  fishing: number;
  foraging: number;
  building: number;
  medicine: number;
  craft: number;
};

export type Needs = {
  hunger: number; // 0 -> 100
  thirst: number; // 0 -> 100
  health: number; // 0 -> 100
  energy: number; // 0 -> 100
  fear: number; // 0 -> 100
};

export type Relationship = {
  targetId: string;
  trust: number; // -100 a +100
  affection: number; // -100 a +100
  grudge: number; // 0 a 100
  grudgeOrigin?: string;
  conflictCount?: number;
  lastConflictDay?: number;
};

export type MemoryEntry = {
  year: number;
  month: number;
  day: number;
  summary: string;
  impact: 'positivo' | 'negativo' | 'neutro' | 'trauma';
  relatedCharacterId?: string;
};

export type CharacterCycleReport = {
  year: number;
  ageAtYear: number;
  sectorId: SectorId;
  tribeName: string | null;
  topRoutines: Array<{ action: ActionType; label: string; percentage: number }>;
  conditionSummary: string;
  criticalDecision: string;
  highlights: string[];
  foodStockEnd: number;
  healthEnd: number;
  statusAtEnd: CharacterStatus;
};

export type CharacterStatus = 'vivo' | 'morto' | 'exilado';

export type Character = {
  id: string;
  slotNumber: number; // 1..100 iniciais, 101 para jogador, 102+ descendentes
  isPlayerAvatar: boolean;
  name: string;
  age: number; // em anos
  sex: 'M' | 'F';
  originRole: string;
  archetype: string;
  traits: PersonalityTraits;
  skills: Skills;
  practiceXP: PracticeXP;
  needs: Needs;
  foodStock: number;
  waterStock: number;
  stoneStock: number;
  oreStock: number;
  hiddenFoodStash?: number;
  shelterLevel: number; // 0-3
  sickDays: number;
  infectedWith: string | null;
  sectorId: SectorId;
  tribeId: string | null;
  status: CharacterStatus;
  causeOfDeath: string | null;
  deathYear: number | null;
  birthYear: number;
  generation: number;
  parentIds: [string, string] | null;
  spouseId: string | null;
  childrenIds: string[];
  lastAction: ActionType;
  lastActionReason: string;
  actionStreak: number;
  relationships: Record<string, Relationship>;
  memories: MemoryEntry[];
  cycleReports: CharacterCycleReport[];
};

export type Sector = {
  id: SectorId;
  name: string;
  description: string;
  // Recursos finitos esgotaveis (nao regeneram)
  wildFoodFinite: number;
  wildFoodInitial: number;
  looseWoodFinite: number;
  looseWoodInitial: number;
  stoneFinite: number;
  stoneInitial: number;
  oreFinite: number;
  oreInitial: number;
  rareHerbsFinite: number;
  rareHerbsInitial: number;
  // Renovaveis lentos (teto primitivo)
  renewableFood: number;
  renewableFoodCapacity: number;
  renewableFoodRegenDaily: number;
  waterAvailable: number;
  waterCapacity: number;
  waterRegenDaily: number;
  farmPlotsDeveloped: number;
  wellBuilt: boolean;
  dangerLevel: number;
  controllingTribeId: string | null;
};

export type TechnologyDiscovery = {
  id: TechId;
  name: string;
  description: string;
  effectSummary: string;
  discoveredById: string;
  discoveredByName: string;
  discoveredByRole: string;
  discoveredDay: number;
  discoveredMonth: number;
  discoveredYear: number;
  knownByTribeIds: string[];
  knownIslandWide: boolean;
};

export type TribeGovernance = 'conselho' | 'lider_forte' | 'hereditaria' | 'cooperativa' | 'tirania';

export type TribeRelationStatus = 'neutro' | 'alianca' | 'tensao' | 'guerra';

export type TribeRelation = {
  hostility: number; // 0-100
  status: TribeRelationStatus;
  origin?: string;
  warStartDay?: number;
};

export type Tribe = {
  id: string;
  name: string;
  color: string;
  leaderId: string | null;
  homeSectorId: SectorId;
  memberIds: string[];
  communalFood: number;
  foundedYear: number;
  governance: TribeGovernance;
  relations?: Record<string, TribeRelation>;
  bannedCharacterIds?: string[];
  lastCoupDay?: number;
  lastLawDay?: number;
};

export type EmergentLawCategory = 'cooperativa' | 'tirania' | 'rancor' | 'capricho' | 'ordem';

export type EmergentLawEffect =
  | 'nao_agressao'
  | 'partilha_escassez'
  | 'protecao_medica'
  | 'tributo_soberano'
  | 'privilegio_elite'
  | 'monopolio_setor'
  | 'inimigo_publico'
  | 'pena_exilio'
  | 'expulsar_doentes'
  | 'obra_forcada'
  | 'toque_recolher';

export type EmergentLaw = {
  id: string;
  title: string;
  description: string;
  proposedById: string | null;
  proposedByName: string;
  yearEnacted: number;
  enactedDay?: number;
  isUserRule: boolean;
  ruleId?: string;
  category?: EmergentLawCategory;
  effectType?: EmergentLawEffect;
  tribeId?: string | null;
  targetSectorId?: SectorId;
  targetCharacterId?: string;
};

export type DiseaseState = {
  id: string;
  name: string;
  contagiousness: number;
  lethality: number;
  targetBias: 'todos' | 'idosos' | 'jovens' | 'praia';
  activeCases: number;
  totalDeaths: number;
  discoveredByIsland: boolean;
  startedYear: number;
};

export type RuleCategory = 'lei' | 'economia' | 'ambiente' | 'catastrofe' | 'ritual';

export type AnnualTriggerType =
  | 'none'
  | 'exile_poorest'
  | 'exile_weakest'
  | 'tax_richest'
  | 'sacrifice_oldest'
  | 'grant_food_aid';

export type RuleModifiers = {
  worldModifiers: {
    singleWaterSource?: boolean;
    waterRegenMultiplier?: number;
    foodRegenMultiplier?: number;
    climateSeverity?: 'normal' | 'frio_extremo' | 'seca_severa' | 'tempestades';
    shelterDamageRate?: number;
    diseaseOutbreak?: {
      name: string;
      contagiousness: number;
      lethality: number;
      targetBias: 'todos' | 'idosos' | 'jovens' | 'praia';
    } | null;
  };
  societyModifiers: {
    theftAllowed?: boolean;
    forcedEqualSharing?: boolean;
    privatePropertyStrict?: boolean;
    hereditaryLeadership?: boolean;
    banViolenceMultiplier?: number;
    actionScoreOffsets?: Partial<Record<ActionType, number>>;
  };
  annualTrigger: {
    type: AnnualTriggerType;
    minPopulation: number;
    description: string;
  };
};

export type ActiveRule = {
  id: string;
  title: string;
  originalPrompt: string;
  category: RuleCategory;
  durationYears: number | null;
  remainingDays: number | null;
  appliedYear: number;
  appliedByAI: boolean;
  explanation: string;
  modifiers: RuleModifiers;
};

export type EventCategory =
  | 'politica'
  | 'sobrevivencia'
  | 'conflito'
  | 'familia'
  | 'catastrofe'
  | 'regra_divina'
  | 'saude'
  | 'tecnologia'
  | 'economia';

export type PauseTier = 'none' | 'first_only' | 'always';
export type StoryTone = 'empolgante' | 'dramatico' | 'triste' | 'tenso';

export type ChronicleEvent = {
  id: string;
  day: number;
  month: number;
  year: number;
  category: EventCategory;
  sectorId?: SectorId;
  title: string;
  description: string;
  narrativeStory: string;
  tone: StoryTone;
  causalNote: string;
  involvedIds: string[];
  importance: 'alta' | 'media';
  pauseTier: PauseTier;
  milestoneKey?: string;
  isUserIntervention?: boolean;
};

export type CultureProfile = {
  identityTitle: string;
  summary: string;
  values: string[];
  cooperationScore: number; // 0-100
  martialScore: number; // 0-100
  innovationScore: number; // 0-100
};

export type StoryMilestone = {
  id: string;
  label: string;
  chapterNumber: number;
  day: number;
  month: number;
  year: number;
  category: EventCategory;
};

export type StoryChapter = {
  id: string;
  number: number;
  title: string;
  eraLabel: string;
  startDay: number;
  startMonth: number;
  startYear: number;
  endDay: number;
  endMonth: number;
  endYear: number;
  isOpen: boolean;
  turningPoint: string;
  paragraphs: string[];
  avatarExcerpt: string | null;
  keyCharacterIds: string[];
  keyEventIds: string[];
  aiExpandedText?: string;
};

export type StoryArc = {
  id: string;
  kind: 'rivalidade' | 'poder' | 'sobrevivencia' | 'linhagem';
  title: string;
  statusLabel: string;
  steps: Array<{ when: string; text: string }>;
  involvedIds: string[];
};

export type YearlySnapshot = {
  year: number;
  populationAlive: number;
  adults: number;
  children: number;
  elders: number;
  birthsThisYear: number;
  deathsThisYear: number;
  exilesThisYear: number;
  totalFood: number;
  totalWater: number;
  finiteReservesPct: number;
  theftsThisYear: number;
  conflictsThisYear: number;
  sharesThisYear: number;
  tradesThisYear: number;
  discoveriesThisYear: number;
  giniInequality: number;
  politicalRegime: string;
  tribeCount: number;
  activeDiseases: number;
  climate: string;
  headline: string;
  events: ChronicleEvent[];
};

export type IslandPresetId = 'equilibrada' | 'escassa' | 'fonte_unica' | 'inverno_rigoroso';

export type YearTrackerState = {
  births: number;
  deaths: number;
  exiles: number;
  thefts: number;
  conflicts: number;
  shares: number;
  trades: number;
  discoveries: number;
  events: ChronicleEvent[];
  charActionCounts: Record<string, Partial<Record<ActionType, number>>>;
  charHighlights: Record<string, string[]>;
  charMinHealth: Record<string, number>;
  charMaxHunger: Record<string, number>;
  charCriticalDecision: Record<string, string>;
};

export type SectorBiomePulse = {
  id: string;
  title: string;
  kind: 'fauna' | 'flora' | 'clima_local';
  polarity: 'bom' | 'ruim';
  summary: string;
  remainingDays: number;
};

export type SimulationState = {
  id: string;
  label: string;
  seed: number;
  rngState: number;
  presetId: IslandPresetId;
  year: number;
  month: number; // 1-12
  day: number; // 1-30
  totalDaysElapsed: number;
  characters: Character[];
  sectors: Record<SectorId, Sector>;
  sectorConditions?: Partial<Record<SectorId, SectorBiomePulse>>;
  tribes: Tribe[];
  laws: EmergentLaw[];
  activeRules: ActiveRule[];
  diseases: DiseaseState[];
  discoveries: TechnologyDiscovery[];
  culture: CultureProfile;
  seenFirstMilestones: string[];
  events: ChronicleEvent[];
  yearlySnapshots: YearlySnapshot[];
  chapters: StoryChapter[];
  milestones: StoryMilestone[];
  nextSlotNumber: number;
  playerAvatarId: string | null;
  lastEmergentLawDay?: number;
  currentYearTracker?: YearTrackerState;
};

export type PlayerAvatarDraft = {
  name: string;
  age: number;
  sex: 'M' | 'F';
  originRole: string;
  traits: PersonalityTraits;
  skills: Skills;
  unlimitedMode: boolean;
  sectorId: SectorId;
};
