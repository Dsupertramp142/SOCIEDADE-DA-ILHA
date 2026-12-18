import type { Character, Sector, SimulationState, Tribe } from '../../types/simulation';
import type { SeededRng } from '../rng';
import type {
  EmergentLawBlueprint,
  EnvironmentOccContext,
  EnvironmentOccurrence,
  LivingIslandOccurrence,
  PersonalOccContext,
  PersonalOccurrence,
  SoloOccContext,
  SoloOccurrence,
} from './catalogTypes';
import { EMERGENT_LAWS_CATALOG } from './emergentLawsCatalog';
import { ENVIRONMENT_OCCURRENCES } from './environmentCatalog';
import { LIVING_ISLAND_OCCURRENCES } from './livingIslandCatalog';
import { PERSONAL_OCCURRENCES } from './personalCatalog';
import { SOLO_OCCURRENCES } from './soloCatalog';

export function pickWeightedOccurrence<T>(
  weighted: Array<{ item: T; weight: number }>,
  rng: SeededRng
): T | null {
  const valid = weighted.filter((w) => w.weight > 0);
  if (valid.length === 0) return null;
  const total = valid.reduce((acc, w) => acc + w.weight, 0);
  if (total <= 0) return valid[0].item;
  let roll = rng.next() * total;
  for (const entry of valid) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return valid[valid.length - 1].item;
}

export function selectPersonalOccurrence(
  ctx: PersonalOccContext,
  rng: SeededRng
): PersonalOccurrence | null {
  const candidates = PERSONAL_OCCURRENCES.filter(
    (occ) => (!occ.minAge || ctx.actor.age >= occ.minAge) && occ.condition(ctx)
  ).map((item) => ({
    item,
    weight: item.weight(ctx),
  }));
  return pickWeightedOccurrence(candidates, rng);
}

export function selectEnvironmentOccurrence(
  ctx: EnvironmentOccContext,
  rng: SeededRng
): EnvironmentOccurrence | null {
  const candidates = ENVIRONMENT_OCCURRENCES.filter(
    (occ) => occ.biomes.includes(ctx.sector.id) && occ.condition(ctx)
  ).map((item) => ({
    item,
    weight: item.weight(ctx),
  }));
  return pickWeightedOccurrence(candidates, rng);
}

export function selectSoloOccurrence(
  ctx: SoloOccContext,
  rng: SeededRng
): SoloOccurrence | null {
  const candidates = SOLO_OCCURRENCES.filter((occ) => occ.condition(ctx)).map((item) => ({
    item,
    weight: item.weight(ctx),
  }));
  return pickWeightedOccurrence(candidates, rng);
}

export function selectLivingIslandPulse(
  sector: Sector,
  state: SimulationState,
  rng: SeededRng
): LivingIslandOccurrence | null {
  const candidates = LIVING_ISLAND_OCCURRENCES.filter((occ) =>
    occ.biomes.includes(sector.id)
  ).map((item) => ({
    item,
    weight: item.weight(sector, state),
  }));
  return pickWeightedOccurrence(candidates, rng);
}

export function getEligibleEmergentLawBlueprints(
  actor: Character,
  state: SimulationState,
  tribe: Tribe | null
): Array<{ item: EmergentLawBlueprint; weight: number }> {
  if (!tribe || tribe.memberIds.length < 4) return [];
  const isLeader = tribe.leaderId === actor.id;
  const isInfluential =
    isLeader || actor.traits.charisma >= 70 || (actor.traits.charisma >= 60 && actor.skills.diplomacy >= 45);
  if (!isInfluential) return [];

  if (state.totalDaysElapsed - (tribe.lastLawDay ?? -999) < 14) return [];
  if (state.totalDaysElapsed - (state.lastEmergentLawDay ?? -999) < 7) return [];

  const existingEffects = new Set(state.laws.map((l) => l.effectType).filter(Boolean));
  return EMERGENT_LAWS_CATALOG.filter((bp) => {
    if (existingEffects.has(bp.effectType)) return false;
    if (typeof bp.minTribeSize === 'number' && tribe.memberIds.length < bp.minTribeSize) return false;
    if (bp.requiresLeaderOrTyrant && !isLeader) return false;
    if (typeof bp.minEmpathy === 'number' && actor.traits.empathy < bp.minEmpathy) return false;
    if (typeof bp.maxEmpathy === 'number' && actor.traits.empathy > bp.maxEmpathy) return false;
    if (typeof bp.minAmbition === 'number' && actor.traits.ambition < bp.minAmbition) return false;
    if (typeof bp.minAggression === 'number' && actor.traits.aggressiveness < bp.minAggression) return false;
    if (bp.condition && !bp.condition(actor, state, tribe)) return false;
    return true;
  })
    .map((item) => ({
      item,
      weight: item.weight(actor, state, tribe),
    }))
    .filter((entry) => entry.weight > 0);
}

export function selectEmergentLawBlueprint(
  actor: Character,
  state: SimulationState,
  tribe: Tribe | null,
  rng: SeededRng
): EmergentLawBlueprint | null {
  const candidates = getEligibleEmergentLawBlueprints(actor, state, tribe);
  return pickWeightedOccurrence(candidates, rng);
}
