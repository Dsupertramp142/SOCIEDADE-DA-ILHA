import type {
  ActionType,
  ActiveRule,
  Character,
  EmergentLaw,
  Sector,
  SectorId,
  TechId,
  Tribe,
} from '../types/simulation';
import { clamp, pickWeightedTop, SeededRng } from './rng';

export type DecisionContext = {
  char: Character;
  sector: Sector;
  allSectors: Record<SectorId, Sector>;
  localChars: Character[];
  tribe: Tribe | null;
  laws: EmergentLaw[];
  activeRules: ActiveRule[];
  knownTechs: Set<TechId>;
  collectiveFear: number;
  climateSeverity: 'normal' | 'frio_extremo' | 'seca_severa' | 'tempestades';
  totalDays: number;
};

export type ScoredDecision = {
  action: ActionType;
  score: number;
  targetId?: string;
  targetSectorId?: SectorId;
  reason: string;
};

function getRuleAggregate(activeRules: ActiveRule[]) {
  let theftAllowed = false;
  let forcedEqualSharing = false;
  let banViolenceMult = 1;
  const offsets: Partial<Record<ActionType, number>> = {};

  for (const rule of activeRules) {
    const sm = rule.modifiers.societyModifiers;
    if (sm.theftAllowed) theftAllowed = true;
    if (sm.forcedEqualSharing) forcedEqualSharing = true;
    if (typeof sm.banViolenceMultiplier === 'number') {
      banViolenceMult = Math.max(banViolenceMult, sm.banViolenceMultiplier);
      if (sm.banViolenceMultiplier === 0) banViolenceMult = 0;
    }
    if (sm.actionScoreOffsets) {
      for (const [k, v] of Object.entries(sm.actionScoreOffsets)) {
        const key = k as ActionType;
        if (typeof v === 'number') {
          offsets[key] = (offsets[key] ?? 0) + v;
        }
      }
    }
  }

  return { theftAllowed, forcedEqualSharing, banViolenceMult, offsets };
}

export function decideCharacterAction(ctx: DecisionContext, rng: SeededRng): ScoredDecision {
  const {
    char,
    sector,
    allSectors,
    localChars,
    tribe,
    laws,
    activeRules,
    knownTechs,
    collectiveFear,
    climateSeverity,
    totalDays,
  } = ctx;

  const t = char.traits;
  const n = char.needs;
  const rules = getRuleAggregate(activeRules);

  if (char.age < 11) {
    if (n.thirst > 65 && sector.waterAvailable > 0) {
      return { action: 'fetch_water', score: 85, reason: 'Sede infantil buscando agua no setor' };
    }
    if (n.hunger > 65 && sector.wildFoodFinite + sector.renewableFood > 1) {
      return { action: 'gather', score: 80, reason: 'Fome infantil coletando frutas proximas' };
    }
    return { action: 'socialize', score: 65, reason: 'Convivencia e aprendizado infantil' };
  }

  const hasAntiTheftLaw =
    !rules.theftAllowed && laws.some((l) => l.id.includes('nao_agressao') || l.id.includes('anti_furto'));
  const lawDeterrence = rules.theftAllowed
    ? 0
    : hasAntiTheftLaw
    ? 34 * rules.banViolenceMult
    : 12 * rules.banViolenceMult;

  const urgencySurvival = n.hunger > 72 || n.thirst > 72 || n.health < 35 ? 1.48 : 1.0;
  const streakPenalty = (act: ActionType) =>
    char.lastAction === act ? Math.min(char.actionStreak, 4) * 5.2 : 0;

  const candidates: ScoredDecision[] = [];

  // 1. Buscar agua (considera poco se armazem_poco existir)
  const hasWellAccess = knownTechs.has('armazem_poco') || sector.wellBuilt;
  const waterSectors = Object.values(allSectors).filter(
    (s) => s.waterAvailable > 1 || (hasWellAccess && s.id !== 'recifes')
  );
  if (waterSectors.length > 0 && n.thirst > 26) {
    const bestWaterSector =
      sector.waterAvailable > 1 || (hasWellAccess && sector.id !== 'recifes')
        ? sector
        : waterSectors[0];
    const score =
      n.thirst * 1.15 * urgencySurvival +
      (char.waterStock < 1 ? 18 : -8) +
      t.prudence * 0.12 -
      streakPenalty('fetch_water');
    candidates.push({
      action: 'fetch_water',
      score,
      targetSectorId: bestWaterSector.id,
      reason: `Sede (${Math.round(n.thirst)}/100) levou a buscar agua em ${bestWaterSector.name}`,
    });
  }

  // 2. Pescar nos recifes (muito melhor com rede_pesca!)
  const reefSector = allSectors.recifes;
  const hasNet = knownTechs.has('rede_pesca');
  if (
    reefSector.wildFoodFinite + reefSector.renewableFood > 1 ||
    hasNet
  ) {
    const fishingTechBonus = hasNet ? 22 : 0;
    const roleBonus = char.originRole.includes('Pescador') || char.originRole.includes('Biologa') ? 10 : 0;
    const score =
      n.hunger * 0.82 * urgencySurvival +
      char.skills.fishing * 0.44 +
      fishingTechBonus +
      roleBonus +
      (char.foodStock < 4 ? t.prudence * 0.22 : 0) +
      (rules.offsets.fish ?? 0) -
      streakPenalty('fish');
    candidates.push({
      action: 'fish',
      score,
      targetSectorId: 'recifes',
      reason: hasNet
        ? `Usou rede e canoa nos recifes (pesca ${Math.round(char.skills.fishing)})`
        : `Pesca costeira com fome em ${Math.round(n.hunger)}/100`,
    });
  }

  // 3. Agricultura no Vale (se agricultura conhecida!)
  if (knownTechs.has('agricultura')) {
    const roleBonus = char.originRole.includes('Botanica') || char.originRole.includes('Agricultor') ? 15 : 0;
    const score =
      n.hunger * 0.78 * urgencySurvival +
      char.skills.foraging * 0.45 +
      t.prudence * 0.28 +
      roleBonus +
      16 -
      streakPenalty('farm');
    candidates.push({
      action: 'farm',
      score,
      targetSectorId: 'vale',
      reason: `Cultivo agricola no Vale Fertil (habilidade ${Math.round(char.skills.foraging)})`,
    });
  }

  // 4. Coletar recursos finitos ou renovaveis no setor
  const sectorFoodTotal = sector.wildFoodFinite + sector.renewableFood;
  if (sectorFoodTotal > 1) {
    const score =
      n.hunger * 0.8 * urgencySurvival +
      char.skills.foraging * 0.4 +
      (sector.wildFoodFinite > 0 ? 8 : -8) +
      (char.foodStock < 3 ? t.prudence * 0.2 : 0) -
      streakPenalty('gather');
    candidates.push({
      action: 'gather',
      score,
      targetSectorId: sector.id,
      reason: `Coleta em ${sector.name} (fome ${Math.round(n.hunger)})`,
    });
  } else if (n.hunger > 52) {
    // Migrar para setor que ainda tenha comida!
    const richerSector = Object.values(allSectors)
      .filter((s) => s.id !== sector.id)
      .sort((a, b) => b.wildFoodFinite + b.renewableFood - (a.wildFoodFinite + a.renewableFood))[0];
    if (richerSector && richerSector.wildFoodFinite + richerSector.renewableFood > 4) {
      candidates.push({
        action: 'gather',
        score: n.hunger * 0.92 + t.courage * 0.15,
        targetSectorId: richerSector.id,
        reason: `Escassez em ${sector.name} forcou migracao para ${richerSector.name}`,
      });
    }
  }

  // Migracao natural quando um setor fica muito superlotado
  if (localChars.length > 30 && n.hunger < 76 && n.thirst < 76) {
    const calmer = Object.values(allSectors)
      .filter((s) => s.id !== sector.id && s.wildFoodFinite + s.renewableFood > 10)
      .sort((a, b) => b.wildFoodFinite + b.renewableFood - (a.wildFoodFinite + a.renewableFood))[0];
    if (calmer) {
      candidates.push({
        action: 'gather',
        score: 36 + t.prudence * 0.35 + (localChars.length - 30) * 1.4,
        targetSectorId: calmer.id,
        reason: `Superlotacao em ${sector.name} motivou mudanca para ${calmer.name}`,
      });
    }
  }

  // 5. Cacar na floresta
  if (allSectors.floresta.wildFoodFinite + allSectors.floresta.renewableFood > 2 && n.health > 42) {
    const score =
      n.hunger * 0.7 * urgencySurvival +
      t.courage * 0.46 +
      char.skills.foraging * 0.28 -
      t.prudence * 0.2 -
      streakPenalty('hunt');
    candidates.push({
      action: 'hunt',
      score,
      targetSectorId: 'floresta',
      reason: `Coragem (${Math.round(t.courage)}) levou a caca na Floresta Alta`,
    });
  }

  // 6. Minerar pedra e minerio (para ferramentas e abrigos!)
  if ((sector.stoneFinite > 0 || sector.oreFinite > 0) && n.hunger < 76) {
    const score =
      t.prudence * 0.35 +
      t.ambition * 0.25 +
      char.skills.building * 0.32 +
      (knownTechs.has('ferramentas_pedra') ? 10 : 4) -
      streakPenalty('mine_stone');
    candidates.push({
      action: 'mine_stone',
      score,
      reason: `Extracao de pedra e minerio em ${sector.name}`,
    });
  }

  // 7. Experimentar e Inovar (Acao natural guiada por ambicao/prudencia/profissao, NUNCA por fome forçada!)
  if (n.hunger < 64 && n.thirst < 64 && n.health > 50) {
    const isTechnical =
      char.originRole.includes('Botanica') ||
      char.originRole.includes('Agricultor') ||
      char.originRole.includes('Engenheiro') ||
      char.originRole.includes('Carpinteiro') ||
      char.originRole.includes('Medica') ||
      char.originRole.includes('Enfermeiro') ||
      char.originRole.includes('Pescador') ||
      char.originRole.includes('Biologa') ||
      char.originRole.includes('Artesa') ||
      char.originRole.includes('Mecanico');
    const score =
      t.ambition * 0.42 +
      t.prudence * 0.34 +
      (isTechnical ? 16 : 0) -
      streakPenalty('experiment');
    candidates.push({
      action: 'experiment',
      score,
      reason: `Ambicao (${Math.round(t.ambition)}) e perfil tecnico voltados a testar novas tecnicas`,
    });
  }

  // 8. Construir abrigo
  if (sector.looseWoodFinite > 2 && char.shelterLevel < 3) {
    const coldPressure = climateSeverity === 'frio_extremo' ? 38 : climateSeverity === 'tempestades' ? 28 : 0;
    const score =
      (3 - char.shelterLevel) * 14 +
      t.prudence * 0.44 +
      char.skills.building * 0.34 +
      coldPressure +
      (rules.offsets.build_shelter ?? 0) -
      (n.hunger > 78 ? 28 : 0) -
      streakPenalty('build_shelter');
    candidates.push({
      action: 'build_shelter',
      score,
      reason:
        coldPressure > 0
          ? `Clima severo motivou reforco de abrigo (nivel ${char.shelterLevel})`
          : `Planejamento de protecao (abrigo nivel ${char.shelterLevel})`,
    });
  }

  // 9. Tratar doentes (Profissao Medica + Personalidade!)
  const sickPeers = localChars.filter((c) => c.id !== char.id && (c.sickDays > 0 || c.needs.health < 55));
  if (sickPeers.length > 0 && (char.skills.medicine >= 28 || t.empathy >= 58 || char.originRole.includes('Medica') || char.originRole.includes('Enfermeiro'))) {
    const target = sickPeers[0];
    const isMedicRole = char.originRole.includes('Medica') || char.originRole.includes('Enfermeiro');
    const techBonus = knownTechs.has('ervas_medicinais') ? 16 : 0;
    const score =
      t.empathy * 0.52 +
      char.skills.medicine * 0.54 +
      (isMedicRole ? 14 : 0) +
      techBonus -
      (n.hunger > 80 ? 30 : 0) -
      streakPenalty('treat_sick');
    candidates.push({
      action: 'treat_sick',
      score,
      targetId: target.id,
      reason:
        t.empathy < 45 && t.ambition >= 60
          ? `Aplicou conhecimento medico em ${target.name} visando compensacao em alimento`
          : `Cuidado medico e empatia (${Math.round(t.empathy)}) para socorrer ${target.name}`,
    });
  }

  // 10. Comercio / Troca (Economia entre habitantes!)
  const tradePartners = localChars.filter((c) => c.id !== char.id && (c.stoneStock > 0 || c.oreStock > 0 || c.foodStock >= 3));
  if (tradePartners.length > 0 && n.hunger < 68 && (char.foodStock >= 3 || char.stoneStock > 0 || char.originRole.includes('Comerciante') || char.originRole.includes('Economista'))) {
    const partner = tradePartners[0];
    const roleBonus = char.originRole.includes('Comerciante') || char.originRole.includes('Economista') ? 18 : 0;
    const score =
      char.skills.diplomacy * 0.42 +
      t.ambition * 0.3 +
      t.prudence * 0.25 +
      roleBonus -
      streakPenalty('trade');
    candidates.push({
      action: 'trade',
      score,
      targetId: partner.id,
      reason: `Negociacao de recursos e suprimentos com ${partner.name}`,
    });
  }

  // 11. Partilhar alimentos
  const hungryPeers = localChars.filter((c) => c.id !== char.id && c.needs.hunger > 58);
  if (hungryPeers.length > 0 && (char.foodStock >= 2 || rules.forcedEqualSharing)) {
    const target = [...hungryPeers].sort((a, b) => {
      const aFam = a.id === char.spouseId || char.childrenIds.includes(a.id) ? 45 : 0;
      const bFam = b.id === char.spouseId || char.childrenIds.includes(b.id) ? 45 : 0;
      const aTrust = char.relationships[a.id]?.trust ?? 0;
      const bTrust = char.relationships[b.id]?.trust ?? 0;
      return bFam + bTrust - (aFam + aTrust);
    })[0];
    const isFamily = target.id === char.spouseId || char.childrenIds.includes(target.id);
    const score =
      t.empathy * 0.65 +
      (isFamily ? 34 : 0) +
      char.foodStock * 3.8 +
      (rules.forcedEqualSharing ? 24 : 0) +
      (rules.offsets.share_food ?? 0) -
      (n.hunger > 70 ? 35 : 0) -
      streakPenalty('share_food');
    candidates.push({
      action: 'share_food',
      score,
      targetId: target.id,
      reason: isFamily
        ? `Priorizou familia dividindo comida com ${target.name}`
        : `Empatia (${Math.round(t.empathy)}) levou a partilhar alimento com ${target.name}`,
    });
  }

  // 12. Roubar suprimentos
  const richTargets = localChars.filter((c) => c.id !== char.id && c.foodStock >= 2);
  if (richTargets.length > 0 && !rules.forcedEqualSharing) {
    const target = [...richTargets].sort((a, b) => {
      const aG = char.relationships[a.id]?.grudge ?? 0;
      const bG = char.relationships[b.id]?.grudge ?? 0;
      const aT = char.relationships[a.id]?.trust ?? 0;
      const bT = char.relationships[b.id]?.trust ?? 0;
      return bG - bT - (aG - aT);
    })[0];
    const rel = char.relationships[target.id];
    const grudgeBonus = rel ? rel.grudge * 0.35 - Math.max(0, rel.trust) * 0.35 : 0;
    const score =
      n.hunger * 0.88 * urgencySurvival +
      t.aggressiveness * 0.6 +
      t.ambition * 0.25 -
      t.empathy * 0.58 -
      t.prudence * 0.25 -
      lawDeterrence +
      grudgeBonus +
      (rules.offsets.steal ?? 0) -
      streakPenalty('steal');
    candidates.push({
      action: 'steal',
      score,
      targetId: target.id,
      reason: rules.theftAllowed
        ? `Com furto liberado, decidiu tomar suprimentos de ${target.name}`
        : `Fome (${Math.round(n.hunger)}) e agressividade (${Math.round(t.aggressiveness)}) motivaram furto contra ${target.name}`,
    });
  }

  // 13. Confronto fisico (com tregua minima de 8 dias entre o mesmo par e motivo real)
  const rivals = localChars
    .filter((c) => {
      if (c.id === char.id) return false;
      const rel = char.relationships[c.id];
      if (!rel || rel.grudge < 32) return false;
      const daysSinceLast = totalDays - (rel.lastConflictDay ?? -999);
      return daysSinceLast >= 8;
    })
    .sort((a, b) => (char.relationships[b.id]?.grudge ?? 0) - (char.relationships[a.id]?.grudge ?? 0));

  if (rivals.length > 0 && n.health > 45) {
    const target = rivals[0];
    const rel = char.relationships[target.id];
    const grudge = rel?.grudge ?? 0;
    const origin =
      rel?.grudgeOrigin ??
      (localChars.length > 26
        ? `disputa por espaco e agua em ${sector.name}`
        : `atrito recente em ${sector.name}`);
    const fearBrake = n.fear > 55 ? 18 : 0;
    const score =
      grudge * 0.65 +
      t.aggressiveness * 0.58 +
      t.courage * 0.28 -
      t.empathy * 0.52 -
      fearBrake -
      lawDeterrence * 1.15 +
      (rules.offsets.attack ?? 0) -
      streakPenalty('attack');
    candidates.push({
      action: 'attack',
      score,
      targetId: target.id,
      reason: `${origin} (rancor ${Math.round(grudge)})`,
    });
  }

  // 14. Articulacao social
  if (localChars.length > 1) {
    const score =
      t.charisma * 0.54 +
      char.skills.diplomacy * 0.34 +
      t.empathy * 0.2 +
      (tribe ? 6 : 16) -
      (n.hunger > 75 || n.thirst > 75 ? 38 : 0) -
      streakPenalty('socialize');
    candidates.push({
      action: 'socialize',
      score,
      reason: `Carisma (${Math.round(t.charisma)}) voltado a aliancas locais`,
    });
  }

  // 15. Propor lei
  if (collectiveFear > 30 && t.charisma >= 55 && !rules.theftAllowed && laws.length < 4) {
    const score =
      collectiveFear * 0.65 +
      t.charisma * 0.45 +
      t.empathy * 0.3 +
      t.prudence * 0.25 -
      (n.hunger > 75 ? 35 : 0);
    candidates.push({
      action: 'propose_law',
      score,
      reason: `Medo coletivo (${Math.round(collectiveFear)}) motivou proposta de lei`,
    });
  }

  // 16. Contestar lideranca
  if (tribe && tribe.leaderId && tribe.leaderId !== char.id && t.ambition >= 62 && t.courage >= 52) {
    const trustInLeader = char.relationships[tribe.leaderId]?.trust ?? 0;
    const score =
      t.ambition * 0.58 +
      t.courage * 0.35 +
      t.charisma * 0.35 -
      trustInLeader * 0.45 -
      t.prudence * 0.2 +
      (rules.offsets.rebel ?? 0) -
      (n.hunger > 80 ? 25 : 0);
    candidates.push({
      action: 'rebel',
      score,
      targetId: tribe.leaderId,
      reason: `Alta ambicao e baixa confianca na lideranca atual`,
    });
  }

  // 17. Descansar
  const restScore = (100 - n.energy) * 0.9 + (100 - n.health) * 0.55 - (n.hunger > 78 ? 20 : 0);
  candidates.push({
    action: 'rest',
    score: clamp(restScore, 8, 95),
    reason: `Energia em ${Math.round(n.energy)}/100; recuperacao fisica`,
  });

  const valid = candidates.filter((c) => c.score > 0);
  if (valid.length === 0) {
    return { action: 'rest', score: 10, reason: 'Recuperacao fisica' };
  }

  return pickWeightedTop(valid, rng, 0.24, 3);
}
