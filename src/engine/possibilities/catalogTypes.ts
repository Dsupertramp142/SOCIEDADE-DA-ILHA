import type { Character, EmergentLawCategory, EmergentLawEffect, Sector, SectorId, SimulationState, Tribe } from '../../types/simulation';

export type PossibilityScope = 'pessoal' | 'ambiente' | 'solo' | 'ilha_viva';

export type PersonalOccContext = {
  actor: Character;
  target: Character;
  sector: Sector;
  state: SimulationState;
  actorTribe: Tribe | null;
  targetTribe: Tribe | null;
  sameTribe: boolean;
  hasFog: boolean;
};

export type PersonalOccurrence = {
  id: string;
  title: string;
  subkind: 'vinculo' | 'intriga' | 'letal' | 'diplomacia' | 'guerra';
  minAge?: number;
  condition: (ctx: PersonalOccContext) => boolean;
  weight: (ctx: PersonalOccContext) => number;
};

export type EnvironmentOccContext = {
  actor: Character;
  sector: Sector;
  state: SimulationState;
  hasFire: boolean;
  hasTools: boolean;
  hasMedicineTech: boolean;
};

export type EnvironmentOccurrence = {
  id: string;
  title: string;
  polarity: 'bom' | 'ruim' | 'neutro';
  biomes: SectorId[];
  condition: (ctx: EnvironmentOccContext) => boolean;
  weight: (ctx: EnvironmentOccContext) => number;
};

export type SoloOccContext = {
  actor: Character;
  sector: Sector;
  state: SimulationState;
  tribe: Tribe | null;
  localCount: number;
};

export type SoloOccurrence = {
  id: string;
  title: string;
  subkind: 'ambicao' | 'mente' | 'exploracao' | 'ritual';
  condition: (ctx: SoloOccContext) => boolean;
  weight: (ctx: SoloOccContext) => number;
};

export type LivingIslandOccurrence = {
  id: string;
  title: string;
  kind: 'fauna' | 'flora' | 'clima_local';
  polarity: 'bom' | 'ruim';
  biomes: SectorId[];
  durationDays: number;
  summary: string;
  weight: (sector: Sector, state: SimulationState) => number;
};

export type EmergentLawBlueprint = {
  effectType: EmergentLawEffect;
  category: EmergentLawCategory;
  titleTemplate: string;
  descriptionTemplate: string;
  requiresLeaderOrTyrant?: boolean;
  requiresHighGrudge?: boolean;
  requiresMadnessOrPower?: boolean;
  minTribeSize?: number;
  minEmpathy?: number;
  maxEmpathy?: number;
  minAmbition?: number;
  minAggression?: number;
  condition?: (actor: Character, state: SimulationState, tribe: Tribe | null) => boolean;
  weight: (actor: Character, state: SimulationState, tribe: Tribe | null) => number;
};
