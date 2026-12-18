import type {
  ActionType,
  ActiveRule,
  Character,
  EmergentLaw,
  Sector,
  SectorBiomePulse,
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
  tribes: Tribe[];
  laws: EmergentLaw[];
  activeRules: ActiveRule[];
  knownTechs: Set<TechId>;
  collectiveFear: number;
  climateSeverity: 'normal' | 'frio_extremo' | 'seca_severa' | 'tempestades';
  sectorCondition?: SectorBiomePulse;
  totalDays: number;
  eligibleLawCount?: number;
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
    tribes,
    laws,
    activeRules,
    knownTechs,
    collectiveFear,
    climateSeverity,
    sectorCondition,
    totalDays,
  } = ctx;

  const t = char.traits;
  const n = char.needs;
  const rules = getRuleAggregate(activeRules);
  const isLeader = Boolean(tribe && tribe.leaderId === char.id);
  const isTyrantTribe = Boolean(tribe && tribe.governance === 'tirania');

  if (char.age < 11) {
    if (n.thirst > 65 && sector.waterAvailable > 0) {
      return { action: 'fetch_water', score: 85, reason: 'Sede infantil buscando agua no setor' };
    }
    if (n.hunger > 65 && sector.wildFoodFinite + sector.renewableFood > 1) {
      return { action: 'gather', score: 80, reason: 'Fome infantil coletando frutas proximas' };
    }
    return { action: 'socialize', score: 65, reason: 'Convivencia e aprendizado infantil' };
  }

  const hasAntiViolenceLaw =
    !rules.theftAllowed &&
    laws.some(
      (l) =>
        l.effectType === 'nao_agressao' ||
        l.effectType === 'pena_exilio' ||
        l.id.includes('nao_agressao') ||
        l.id.includes('anti_furto')
    );
  const hasCurfewLaw = laws.some((l) => l.effectType === 'toque_recolher');
  const hasForcedLaborLaw = laws.some((l) => l.effectType === 'obra_forcada' && (!l.tribeId || l.tribeId === char.tribeId));
  const publicEnemies = new Set(
    laws.filter((l) => l.effectType === 'inimigo_publico' && l.targetCharacterId).map((l) => l.targetCharacterId!)
  );

  const winterMonth = Math.floor((totalDays % 360) / 30) + 1;
  const isNaturalColdWave = winterMonth === 6 || winterMonth === 7;
  const coldExposed =
    (climateSeverity === 'frio_extremo' ||
      climateSeverity === 'tempestades' ||
      (isNaturalColdWave && !knownTechs.has('fogueira'))) &&
    char.shelterLevel === 0;
  const hungerPressure = n.hunger >= 60 ? clamp((n.hunger - 60) / 40, 0, 1) : 0;
  const thirstPressure = n.thirst >= 60 ? clamp((n.thirst - 60) / 40, 0, 1) : 0;
  const coldPressureLevel = coldExposed ? (climateSeverity === 'frio_extremo' ? 0.85 : 0.55) : 0;
  const sickPressure = char.sickDays > 0 || n.health < 45 ? 0.5 : 0;
  const despair = Math.max(hungerPressure, thirstPressure, coldPressureLevel, sickPressure);
  const effectiveEmpathy = t.empathy * (1 - despair * 0.62);

  // Tirano goza de imunidade pratica sobre regras de contencao; desespero tambem corrói obediencia a leis
  const baseLawDeterrence =
    rules.theftAllowed || (isLeader && isTyrantTribe)
      ? 0
      : hasAntiViolenceLaw
      ? 30 * rules.banViolenceMult
      : 9 * rules.banViolenceMult;
  const lawDeterrence = baseLawDeterrence * (1 - despair * 0.68);

  const urgencySurvival = n.hunger > 74 || n.thirst > 74 || n.health < 36 || coldExposed ? 1.54 : 1.0;
  const wellFedFreedom = n.hunger < 64 && n.thirst < 64 && n.health > 42 ? 1.24 : 0.78;
  const streakPenalty = (act: ActionType) =>
    char.lastAction === act ? Math.min(char.actionStreak, 4) * 5.8 : 0;

  const candidates: ScoredDecision[] = [];

  // 1. Buscar agua (prioriza reserva real ou poco artesiano utilizavel)
  const knowsWellTech = knownTechs.has('armazem_poco');
  const hasSectorWell = (s: Sector) => (s.wellBuilt || knowsWellTech) && s.id !== 'recifes';
  const canProvideWater = (s: Sector) => s.waterAvailable >= 1 || hasSectorWell(s);
  const waterSectors = Object.values(allSectors)
    .filter(canProvideWater)
    .sort((a, b) => {
      const aScore = (hasSectorWell(a) ? 120 : 0) + a.waterAvailable + a.waterRegenDaily * 2;
      const bScore = (hasSectorWell(b) ? 120 : 0) + b.waterAvailable + b.waterRegenDaily * 2;
      return bScore - aScore;
    });
  if (waterSectors.length > 0 && n.thirst > 26) {
    const stayCurrent =
      sector.waterAvailable >= 2 ||
      hasSectorWell(sector) ||
      (sector.waterAvailable >= 1 && waterSectors[0].id === sector.id);
    const bestWaterSector = stayCurrent ? sector : waterSectors[0];
    const emergencyBoost = n.thirst >= 76 ? 48 : 0;
    const score =
      n.thirst * 1.18 * urgencySurvival +
      emergencyBoost +
      (char.waterStock < 1 ? 16 : -6) +
      t.prudence * 0.1 -
      streakPenalty('fetch_water');
    candidates.push({
      action: 'fetch_water',
      score,
      targetSectorId: bestWaterSector.id,
      reason: `Sede (${Math.round(n.thirst)}/100) levou a buscar agua em ${bestWaterSector.name}`,
    });
  }

  // 2. Pescar nos recifes (cardume vivo ou rede ampliam muito a busca)
  const reefSector = allSectors.recifes;
  const hasNet = knownTechs.has('rede_pesca');
  if (reefSector.wildFoodFinite + reefSector.renewableFood > 1 || hasNet) {
    const fishingTechBonus = hasNet ? 22 : 0;
    const pulseBonus = sector.id === 'recifes' && sectorCondition?.polarity === 'bom' && sectorCondition.kind === 'fauna' ? 14 : 0;
    const roleBonus = char.originRole.includes('Pescador') || char.originRole.includes('Biologa') ? 10 : 0;
    const score =
      n.hunger * 0.78 * urgencySurvival +
      char.skills.fishing * 0.42 +
      fishingTechBonus +
      pulseBonus +
      roleBonus +
      (char.foodStock < 4 ? t.prudence * 0.2 : 0) +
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

  // 3. Agricultura no Vale
  if (knownTechs.has('agricultura')) {
    const roleBonus = char.originRole.includes('Botanica') || char.originRole.includes('Agricultor') ? 15 : 0;
    const score =
      n.hunger * 0.76 * urgencySurvival +
      char.skills.foraging * 0.44 +
      t.prudence * 0.26 +
      roleBonus +
      15 -
      streakPenalty('farm');
    candidates.push({
      action: 'farm',
      score,
      targetSectorId: 'vale',
      reason: `Cultivo agricola no Vale Fertil (habilidade ${Math.round(char.skills.foraging)})`,
    });
  }

  // 4. Coletar no setor (com risco de monopolio de cla!)
  const sectorFoodTotal = sector.wildFoodFinite + sector.renewableFood;
  const monopolyLaw = laws.find((l) => l.effectType === 'monopolio_setor' && l.targetSectorId === sector.id);
  const blockedByMonopoly = Boolean(monopolyLaw && monopolyLaw.tribeId && monopolyLaw.tribeId !== char.tribeId && t.courage < 68);
  if (sectorFoodTotal > 1 && !blockedByMonopoly) {
    const score =
      n.hunger * 0.76 * urgencySurvival +
      char.skills.foraging * 0.36 +
      (sector.wildFoodFinite > 0 ? 6 : -8) +
      (char.foodStock < 3 ? t.prudence * 0.18 : 0) -
      streakPenalty('gather');
    candidates.push({
      action: 'gather',
      score,
      targetSectorId: sector.id,
      reason: `Coleta em ${sector.name} (fome ${Math.round(n.hunger)})`,
    });
  } else if (n.hunger > 52) {
    const richerSector = Object.values(allSectors)
      .filter((s) => s.id !== sector.id)
      .sort((a, b) => b.wildFoodFinite + b.renewableFood - (a.wildFoodFinite + a.renewableFood))[0];
    if (richerSector && richerSector.wildFoodFinite + richerSector.renewableFood > 4) {
      candidates.push({
        action: 'gather',
        score: n.hunger * 0.92 + t.courage * 0.15,
        targetSectorId: richerSector.id,
        reason: `Escassez ou bloqueio em ${sector.name} motivou deslocamento para ${richerSector.name}`,
      });
    }
  }

  // Migracao natural por superlotacao
  if (localChars.length > 28 && n.hunger < 76 && n.thirst < 76 && !hasCurfewLaw) {
    const calmer = Object.values(allSectors)
      .filter((s) => s.id !== sector.id && s.wildFoodFinite + s.renewableFood > 10)
      .sort((a, b) => b.wildFoodFinite + b.renewableFood - (a.wildFoodFinite + a.renewableFood))[0];
    if (calmer) {
      candidates.push({
        action: 'gather',
        score: 38 + t.prudence * 0.3 + (localChars.length - 28) * 1.4,
        targetSectorId: calmer.id,
        reason: `Superlotacao em ${sector.name} motivou mudanca para ${calmer.name}`,
      });
    }
  }

  // 5. Cacar na floresta
  if (allSectors.floresta.wildFoodFinite + allSectors.floresta.renewableFood > 2 && n.health > 42) {
    const predatorPenalty =
      sector.id === 'floresta' && sectorCondition?.id === 'island_javalis_floresta' && !knownTechs.has('fogueira')
        ? 14
        : 0;
    const score =
      n.hunger * 0.68 * urgencySurvival +
      t.courage * 0.44 +
      char.skills.foraging * 0.25 -
      t.prudence * 0.18 -
      predatorPenalty -
      streakPenalty('hunt');
    candidates.push({
      action: 'hunt',
      score,
      targetSectorId: 'floresta',
      reason: `Coragem (${Math.round(t.courage)}) levou a caca na Floresta Alta`,
    });
  }

  // 6. Minerar pedra e minerio
  if ((sector.stoneFinite > 0 || sector.oreFinite > 0) && n.hunger < 76) {
    const forcedBonus = hasForcedLaborLaw && !isLeader ? 18 : 0;
    const score =
      t.prudence * 0.32 +
      t.ambition * 0.24 +
      char.skills.building * 0.3 +
      forcedBonus +
      (knownTechs.has('ferramentas_pedra') ? 10 : 4) -
      streakPenalty('mine_stone');
    candidates.push({
      action: 'mine_stone',
      score,
      reason: forcedBonus > 0
        ? `Obra forcada do soberano pressionou mineracao em ${sector.name}`
        : `Extracao de pedra e minerio em ${sector.name}`,
    });
  }

  // 7. Experimentar e Inovar (a necessidade tambem impulsiona invencoes praticas!)
  if (n.hunger < 90 && n.thirst < 90 && n.health > 30) {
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
    const waterInventionNeed = !knownTechs.has('armazem_poco') && (n.thirst >= 52 || sector.waterAvailable <= 6) ? 18 : 0;
    const foodInventionNeed =
      (!knownTechs.has('fogueira') || !knownTechs.has('agricultura') || !knownTechs.has('rede_pesca')) &&
      (n.hunger >= 52 || sector.wildFoodFinite <= 35)
        ? 18
        : 0;
    const coldInventionNeed =
      (!knownTechs.has('fogueira') || !knownTechs.has('abrigo_solido')) &&
      (coldExposed || climateSeverity === 'frio_extremo' || climateSeverity === 'tempestades')
        ? 22
        : 0;
    const medInventionNeed = !knownTechs.has('ervas_medicinais') && (char.sickDays > 0 || localChars.some((c) => c.sickDays > 0)) ? 18 : 0;
    const necessityBoost = Math.max(waterInventionNeed, foodInventionNeed, coldInventionNeed, medInventionNeed);
    const creativeBase =
      (t.ambition * 0.38 + t.prudence * 0.34 + (isTechnical ? 16 : 2)) * (necessityBoost > 0 ? 1.05 : wellFedFreedom);
    const score = creativeBase + necessityBoost - streakPenalty('experiment');
    const needLabel =
      coldInventionNeed >= necessityBoost && coldInventionNeed > 0
        ? 'Pressao do frio e clima levou a testar solucoes de fogo e abrigo'
        : waterInventionNeed >= necessityBoost && waterInventionNeed > 0
        ? 'Escassez de agua motivou experimentar formas de reserva e poco'
        : medInventionNeed >= necessityBoost && medInventionNeed > 0
        ? 'Casos de doenca impulsionaram busca por ervas e cura'
        : foodInventionNeed > 0
        ? 'Fome e escassez motivaram testar novas tecnicas de alimento'
        : `Ambicao (${Math.round(t.ambition)}) e perfil tecnico voltados a testar novas tecnicas`;
    candidates.push({
      action: 'experiment',
      score,
      reason: needLabel,
    });
  }

  // 8. Construir abrigo
  if (sector.looseWoodFinite > 2 && char.shelterLevel < 3) {
    const coldPressure =
      climateSeverity === 'frio_extremo'
        ? 44
        : climateSeverity === 'tempestades'
        ? 34
        : isNaturalColdWave
        ? 22
        : 0;
    const forcedBonus = hasForcedLaborLaw && !isLeader ? 20 : 0;
    const score =
      (3 - char.shelterLevel) * 14 +
      t.prudence * 0.42 +
      char.skills.building * 0.32 +
      coldPressure +
      forcedBonus +
      (rules.offsets.build_shelter ?? 0) -
      (n.hunger > 82 ? 22 : 0) -
      streakPenalty('build_shelter');
    candidates.push({
      action: 'build_shelter',
      score,
      reason:
        forcedBonus > 0
          ? `Decreto de obra forcada impôs construcao em ${sector.name}`
          : coldPressure > 0
          ? `Frio e clima motivaram reforco de abrigo (nivel ${char.shelterLevel})`
          : `Planejamento de protecao (abrigo nivel ${char.shelterLevel})`,
    });
  }

  // 9. Tratar doentes
  const sickPeers = localChars.filter((c) => c.id !== char.id && (c.sickDays > 0 || c.needs.health < 55) && !publicEnemies.has(c.id));
  if (sickPeers.length > 0 && (char.skills.medicine >= 26 || t.empathy >= 55 || char.originRole.includes('Medica') || char.originRole.includes('Enfermeiro'))) {
    const target = sickPeers[0];
    const isMedicRole = char.originRole.includes('Medica') || char.originRole.includes('Enfermeiro');
    const techBonus = knownTechs.has('ervas_medicinais') ? 16 : 0;
    const medLawBonus = laws.some((l) => l.effectType === 'protecao_medica') ? 16 : 0;
    const score =
      t.empathy * 0.5 +
      char.skills.medicine * 0.52 +
      (isMedicRole ? 14 : 0) +
      techBonus +
      medLawBonus -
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

  // 10. Comercio / Troca
  const tradePartners = localChars.filter(
    (c) => c.id !== char.id && !publicEnemies.has(c.id) && (c.stoneStock > 0 || c.oreStock > 0 || c.foodStock >= 3)
  );
  if (tradePartners.length > 0 && n.hunger < 68 && (char.foodStock >= 3 || char.stoneStock > 0 || char.originRole.includes('Comerciante') || char.originRole.includes('Economista'))) {
    const partner = tradePartners[0];
    const roleBonus = char.originRole.includes('Comerciante') || char.originRole.includes('Economista') ? 18 : 0;
    const score =
      (char.skills.diplomacy * 0.4 + t.ambition * 0.28 + t.prudence * 0.24 + roleBonus) * wellFedFreedom -
      streakPenalty('trade');
    candidates.push({
      action: 'trade',
      score,
      targetId: partner.id,
      reason: `Negociacao de recursos e suprimentos com ${partner.name}`,
    });
  }

  // 11. Partilhar alimentos
  const hungryPeers = localChars.filter((c) => c.id !== char.id && c.needs.hunger > 55 && !publicEnemies.has(c.id));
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
      t.empathy * 0.62 +
      (isFamily ? 34 : 0) +
      char.foodStock * 3.6 +
      (rules.forcedEqualSharing ? 24 : 0) +
      (rules.offsets.share_food ?? 0) -
      (n.hunger > 72 ? 36 : 0) -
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

  // 12. Roubar suprimentos (comida OU agua sob sede severa)
  const needsWaterSteal = n.thirst >= 58 && n.thirst >= n.hunger;
  const richTargets = localChars.filter(
    (c) => c.id !== char.id && (c.foodStock >= 2 || (n.thirst >= 55 && c.waterStock >= 1))
  );
  if (richTargets.length > 0 && (!rules.forcedEqualSharing || despair >= 0.55)) {
    const target = [...richTargets].sort((a, b) => {
      const aG = char.relationships[a.id]?.grudge ?? 0;
      const bG = char.relationships[b.id]?.grudge ?? 0;
      const aT = char.relationships[a.id]?.trust ?? 0;
      const bT = char.relationships[b.id]?.trust ?? 0;
      const aSupply = (needsWaterSteal ? a.waterStock * 22 : a.foodStock * 6);
      const bSupply = (needsWaterSteal ? b.waterStock * 22 : b.foodStock * 6);
      return bG - bT + bSupply - (aG - aT + aSupply);
    })[0];
    const rel = char.relationships[target.id];
    const grudgeBonus = rel ? rel.grudge * 0.35 - Math.max(0, rel.trust) * 0.3 : 0;
    const fogBonus = sectorCondition?.id === 'island_neblina_espessa' ? 14 : 0;
    const needDrive = Math.max(n.hunger, n.thirst, coldExposed ? 66 : 0);
    const score =
      needDrive * 0.9 * urgencySurvival +
      despair * 22 +
      t.aggressiveness * 0.55 +
      t.ambition * 0.24 -
      effectiveEmpathy * 0.55 -
      t.prudence * 0.2 * (1 - despair * 0.5) -
      lawDeterrence +
      grudgeBonus +
      fogBonus +
      (rules.offsets.steal ?? 0) -
      streakPenalty('steal');
    candidates.push({
      action: 'steal',
      score,
      targetId: target.id,
      reason: rules.theftAllowed
        ? `Com furto liberado, decidiu tomar suprimentos de ${target.name}`
        : needsWaterSteal && target.waterStock > 0
        ? `Sede severa (${Math.round(n.thirst)}/100) empurrou a furtar agua de ${target.name}`
        : coldExposed
        ? `Frio sem abrigo e privacao levaram ao furto contra ${target.name}`
        : `Fome (${Math.round(n.hunger)}/100) e desespero motivaram furto contra ${target.name}`,
    });
  }

  // 13. Confronto fisico (por rancor OU disputa desesperada por comida/agua/abrigo)
  const rivals = localChars
    .filter((c) => {
      if (c.id === char.id) return false;
      const rel = char.relationships[c.id];
      const isMarked = publicEnemies.has(c.id);
      const desperateLoot =
        (n.hunger >= 72 && c.foodStock >= 2) ||
        (n.thirst >= 72 && c.waterStock >= 1) ||
        (coldExposed && c.shelterLevel > char.shelterLevel);
      if (!isMarked && (!rel || rel.grudge < 28) && !(desperateLoot && (t.aggressiveness >= 42 || despair >= 0.6))) {
        return false;
      }
      const daysSinceLast = totalDays - (rel?.lastConflictDay ?? -999);
      return daysSinceLast >= (desperateLoot ? 4 : 8);
    })
    .sort((a, b) => {
      const aNeedLoot = (n.thirst >= 72 ? a.waterStock * 25 : 0) + (n.hunger >= 72 ? a.foodStock * 10 : 0);
      const bNeedLoot = (n.thirst >= 72 ? b.waterStock * 25 : 0) + (n.hunger >= 72 ? b.foodStock * 10 : 0);
      return (char.relationships[b.id]?.grudge ?? 0) + bNeedLoot - ((char.relationships[a.id]?.grudge ?? 0) + aNeedLoot);
    });

  if (rivals.length > 0 && n.health > 34) {
    const target = rivals[0];
    const rel = char.relationships[target.id];
    const grudge = rel?.grudge ?? 0;
    const isMarked = publicEnemies.has(target.id);
    const needConflictReason =
      n.thirst >= 72 && target.waterStock >= 1
        ? `disputa desesperada por agua em ${sector.name}`
        : n.hunger >= 72 && target.foodStock >= 2
        ? `saque por fome aguda em ${sector.name}`
        : coldExposed && target.shelterLevel > char.shelterLevel
        ? `tomada de abrigo contra o frio em ${sector.name}`
        : null;
    const origin =
      needConflictReason ??
      rel?.grudgeOrigin ??
      (isMarked ? `decreto de inimigo publico em ${sector.name}` : `atrito recente em ${sector.name}`);
    const fearBrake = n.fear > 64 && despair < 0.6 ? 14 : 0;
    const score =
      grudge * 0.58 +
      despair * 46 +
      (needConflictReason ? 22 : 0) +
      (isMarked ? 26 : 0) +
      t.aggressiveness * 0.52 +
      t.courage * 0.26 -
      effectiveEmpathy * 0.48 -
      fearBrake -
      (isMarked ? 0 : lawDeterrence) +
      (rules.offsets.attack ?? 0) -
      streakPenalty('attack');
    candidates.push({
      action: 'attack',
      score,
      targetId: target.id,
      reason: needConflictReason ? `${origin} (desespero ${Math.round(despair * 100)}%)` : `${origin} (rancor ${Math.round(grudge)})`,
    });
  }

  // 14. Assassinato / Emboscada Letal / Saque Mortal por Desespero
  const lethalTargets = localChars.filter((c) => {
    if (c.id === char.id) return false;
    const grudge = char.relationships[c.id]?.grudge ?? 0;
    const isMarked = publicEnemies.has(c.id);
    const isTyrantTarget = tribes.some((tr) => tr.leaderId === c.id && tr.governance === 'tirania');
    const isTyrantExecution = isLeader && isTyrantTribe && grudge >= 60;
    const desperateLethal =
      despair >= 0.72 &&
      (c.foodStock >= 3 || c.waterStock >= 2) &&
      t.aggressiveness >= 54 &&
      effectiveEmpathy <= 40;
    return (
      (grudge >= 70 && t.aggressiveness >= 58 && effectiveEmpathy <= 48) ||
      (isMarked && t.aggressiveness >= 52 && grudge >= 25) ||
      (isTyrantTarget && grudge >= 50 && t.courage >= 60) ||
      isTyrantExecution ||
      desperateLethal
    );
  });
  if (lethalTargets.length > 0 && n.health >= 36) {
    const target = [...lethalTargets].sort(
      (a, b) =>
        (char.relationships[b.id]?.grudge ?? 0) +
        b.foodStock * 5 -
        ((char.relationships[a.id]?.grudge ?? 0) + a.foodStock * 5)
    )[0];
    const grudge = char.relationships[target.id]?.grudge ?? 0;
    const fogBonus = sectorCondition?.id === 'island_neblina_espessa' ? 14 : 0;
    const isMarked = publicEnemies.has(target.id);
    const desperateAmbush = despair >= 0.72 && grudge < 55;
    const score =
      grudge * 0.45 +
      despair * 36 +
      t.aggressiveness * 0.38 +
      t.ambition * 0.18 +
      (isMarked ? 20 : 0) +
      fogBonus -
      effectiveEmpathy * 0.62 -
      streakPenalty('assassinate');
    candidates.push({
      action: 'assassinate',
      score,
      targetId: target.id,
      reason: desperateAmbush
        ? `desespero extremo de sobrevivencia levou a emboscada por suprimentos de ${target.name}`
        : char.relationships[target.id]?.grudgeOrigin ??
          `odio profundo e oportunidade mortal contra ${target.name}`,
    });
  }

  // 15. Guerra entre Clas (Incursao / Disputa por Territorio e Recursos Vitais)
  if (tribe && tribe.relations) {
    const warEnemies = Object.entries(tribe.relations)
      .filter(([, rel]) => rel.status === 'guerra')
      .map(([tid]) => tribes.find((x) => x.id === tid))
      .filter((x): x is Tribe => Boolean(x));

    if (warEnemies.length > 0 && n.health >= 42) {
      const enemyTribe = rng.pick(warEnemies);
      const localEnemy = localChars.find((c) => c.tribeId === enemyTribe.id);
      const targetSec = localEnemy ? sector.id : enemyTribe.homeSectorId;
      const resourceDrive = n.hunger >= 70 || n.thirst >= 70 ? 16 : 0;
      const score =
        (44 + resourceDrive + t.courage * 0.36 + t.aggressiveness * 0.36 - effectiveEmpathy * 0.22) *
          (isLeader ? 1.15 : 1.0) -
        streakPenalty('clan_war');
      candidates.push({
        action: 'clan_war',
        score,
        targetId: localEnemy?.id ?? enemyTribe.leaderId ?? undefined,
        targetSectorId: targetSec,
        reason:
          resourceDrive > 0
            ? `Escassez acirrou guerra por territorio e reservas contra ${enemyTribe.name}`
            : `Guerra declarada contra ${enemyTribe.name}`,
      });
    }
  }

  // 16. Articulacao social e Pacote Pessoal (boatos, ensino, diplomacia, cisao)
  if (localChars.length > 1) {
    const curfewPenalty = hasCurfewLaw ? 22 : 0;
    const score =
      (t.charisma * 0.56 + char.skills.diplomacy * 0.38 + t.empathy * 0.18 + (tribe ? 14 : 22)) *
        wellFedFreedom -
      curfewPenalty -
      (n.hunger > 76 || n.thirst > 76 ? 35 : 0) -
      streakPenalty('socialize');
    candidates.push({
      action: 'socialize',
      score,
      reason: `Carisma (${Math.round(t.charisma)}) voltado a articulacao, ensino ou intriga social`,
    });
  }

  // 17. Exploracao livre do ambiente (Pacote Ambiente: achados, recursos, acidentes)
  if (n.hunger < 76 && n.thirst < 76 && n.health > 40) {
    const pulseBoost = sectorCondition?.polarity === 'bom' ? 12 : 0;
    const score =
      (28 + t.courage * 0.36 + t.prudence * 0.26 + pulseBoost) * wellFedFreedom -
      streakPenalty('explore_nature');
    candidates.push({
      action: 'explore_nature',
      score,
      reason: `Exploracao autonoma do bioma ${sector.name}`,
    });
  }

  // 18. Impulsos Solo / Livre-arbitrio individual (Pacote Solo: esconderijos, treinos, obsessoes, migracao)
  if (n.health > 38) {
    const hasStashHunger = (char.hiddenFoodStash ?? 0) > 0 && n.hunger >= 55 ? 48 : 0;
    const score =
      Math.max(
        hasStashHunger,
        (26 + Math.max(t.ambition, t.courage, t.prudence) * 0.38) * wellFedFreedom
      ) - streakPenalty('solo_impulse');
    candidates.push({
      action: 'solo_impulse',
      score,
      reason:
        hasStashHunger > 0
          ? `Fome levou a recuperar esconderijo secreto`
          : `Decisao propria guiada por ambicao e personalidade`,
    });
  }

  // 19. Propor Lei ou Decreto de Regime (exige tribo organizada, autoridade/carisma e gatilho real)
  const maxGrudge = Math.max(0, ...Object.values(char.relationships).map((r) => r.grudge));
  const canProposeLaw =
    laws.length < 7 &&
    !rules.theftAllowed &&
    (ctx.eligibleLawCount ?? 0) > 0;
  if (canProposeLaw && n.hunger < 74 && n.thirst < 74) {
    const leaderBonus = isLeader ? 18 : 4;
    const crisisBonus = stateOrFearBonus(collectiveFear, maxGrudge) * 0.7;
    const score =
      (16 + leaderBonus + crisisBonus + t.charisma * 0.24 + t.ambition * 0.18) * wellFedFreedom -
      streakPenalty('propose_law');
    candidates.push({
      action: 'propose_law',
      score,
      reason: isLeader
        ? `Autoridade da lideranca buscou decretar nova lei diante do contexto da tribo`
        : `Articulacao politica na tribo diante de desafios concretos da ilha`,
    });
  }

  // 20. Contestar lideranca / Golpe / Revolta por Fome ou Tirania (tregua de 20 dias entre golpes na mesma tribo)
  const coupCooldownOk = !tribe || totalDays - (tribe.lastCoupDay ?? -999) >= 20;
  const tribeLeaderChar = tribe?.leaderId ? localChars.find((c) => c.id === tribe.leaderId) : undefined;
  const hungerRevoltTrigger =
    despair >= 0.5 && (tribeLeaderChar ? tribeLeaderChar.foodStock >= 3 || tribe?.governance === 'tirania' : false);
  if (
    tribe &&
    tribe.leaderId &&
    tribe.leaderId !== char.id &&
    coupCooldownOk &&
    ((t.ambition >= 60 && t.courage >= 52) || hungerRevoltTrigger)
  ) {
    const trustInLeader = char.relationships[tribe.leaderId]?.trust ?? 0;
    const grudgeInLeader = char.relationships[tribe.leaderId]?.grudge ?? 0;
    const tyrannyPressure = tribe.governance === 'tirania' ? 28 : 0;
    const hungerRevoltBonus = hungerRevoltTrigger ? 26 + despair * 18 : 0;
    const score =
      t.ambition * 0.48 +
      t.courage * 0.34 +
      t.charisma * 0.3 +
      grudgeInLeader * 0.32 +
      tyrannyPressure +
      hungerRevoltBonus -
      trustInLeader * 0.42 -
      t.prudence * 0.14 * (1 - despair * 0.5) +
      (rules.offsets.rebel ?? 0) -
      streakPenalty('rebel');
    candidates.push({
      action: 'rebel',
      score,
      targetId: tribe.leaderId,
      reason:
        hungerRevoltTrigger
          ? `Fome e desespero provocaram revolta contra a lideranca de ${tribe.name}`
          : tribe.governance === 'tirania'
          ? `Opressao e decretos da tirania motivaram rebeliao contra ${tribe.name}`
          : `Alta ambicao e baixa confianca na lideranca atual`,
    });
  }

  // 21. Descansar
  const forcedRestPenalty = hasForcedLaborLaw && !isLeader ? 14 : 0;
  const restScore =
    (100 - n.energy) * 0.88 + (100 - n.health) * 0.52 - (n.hunger > 78 ? 20 : 0) - forcedRestPenalty;
  candidates.push({
    action: 'rest',
    score: clamp(restScore, 8, 92),
    reason: `Energia em ${Math.round(n.energy)}/100; recuperacao fisica`,
  });

  const valid = candidates.filter((c) => c.score > 0);
  if (valid.length === 0) {
    return { action: 'rest', score: 10, reason: 'Recuperacao fisica' };
  }

  const inCriticalSurvival = n.thirst >= 78 || n.hunger >= 78;
  return pickWeightedTop(valid, rng, inCriticalSurvival ? 0.16 : 0.4, inCriticalSurvival ? 2 : 5);
}

function stateOrFearBonus(collectiveFear: number, maxGrudge: number): number {
  return Math.min(28, collectiveFear * 0.45 + maxGrudge * 0.25);
}
