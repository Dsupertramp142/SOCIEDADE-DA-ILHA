import type { PersonalOccurrence } from './catalogTypes';

export const PERSONAL_OCCURRENCES: PersonalOccurrence[] = [
  // === VINCULOS & COOPERACAO ===
  {
    id: 'pers_ensinar_oficio',
    title: 'Ensino de oficio pratico',
    subkind: 'vinculo',
    condition: ({ actor, target }) =>
      (actor.relationships[target.id]?.trust ?? 0) >= 5 &&
      actor.traits.empathy >= 45 &&
      (actor.skills.fishing > target.skills.fishing + 12 ||
        actor.skills.foraging > target.skills.foraging + 12 ||
        actor.skills.building > target.skills.building + 12 ||
        actor.skills.medicine > target.skills.medicine + 12),
    weight: ({ actor, target }) =>
      18 + actor.traits.empathy * 0.25 + (actor.relationships[target.id]?.trust ?? 0) * 0.3,
  },
  {
    id: 'pers_pacto_protecao',
    title: 'Pacto de protecao mutua',
    subkind: 'vinculo',
    condition: ({ actor, target }) =>
      (actor.relationships[target.id]?.trust ?? 0) >= 18 && actor.needs.fear + target.needs.fear >= 25,
    weight: ({ actor, target }) =>
      14 + actor.traits.courage * 0.2 + target.traits.empathy * 0.15,
  },
  {
    id: 'pers_reconciliacao',
    title: 'Conversa de reconciliacao',
    subkind: 'vinculo',
    condition: ({ actor, target }) => {
      const g = actor.relationships[target.id]?.grudge ?? 0;
      return g >= 12 && g <= 48 && actor.traits.empathy >= 52;
    },
    weight: ({ actor }) => 10 + actor.traits.empathy * 0.28 + actor.skills.diplomacy * 0.2,
  },
  {
    id: 'pers_partilha_secreta_ervas',
    title: 'Partilha discreta de ervas e cuidados',
    subkind: 'vinculo',
    condition: ({ target, sector }) => target.needs.health < 72 && sector.rareHerbsFinite > 0,
    weight: ({ actor }) => 12 + actor.traits.empathy * 0.3 + actor.skills.medicine * 0.25,
  },
  {
    id: 'pers_troca_conhecimento_tecnico',
    title: 'Troca de tecnicas e experiencias',
    subkind: 'vinculo',
    condition: ({ actor, target }) =>
      actor.traits.prudence >= 48 && target.traits.prudence >= 45 && (actor.relationships[target.id]?.trust ?? 0) >= 0,
    weight: ({ actor }) => 12 + actor.traits.prudence * 0.2 + actor.traits.charisma * 0.15,
  },
  {
    id: 'pers_acolhimento_orfao',
    title: 'Acolhimento de jovem ou isolado',
    subkind: 'vinculo',
    condition: ({ actor, target }) => !target.tribeId && target.age <= 24 && actor.traits.empathy >= 62,
    weight: ({ actor }) => 14 + actor.traits.empathy * 0.32,
  },
  {
    id: 'pers_media_conflito',
    title: 'Mediacao de tensoes locais',
    subkind: 'vinculo',
    condition: ({ actor }) => actor.traits.charisma >= 58 && actor.traits.empathy >= 52,
    weight: ({ actor }) => 11 + actor.traits.charisma * 0.25 + actor.skills.diplomacy * 0.22,
  },
  {
    id: 'pers_refeicao_compartilhada',
    title: 'Refeicao conjunta em volta do fogo',
    subkind: 'vinculo',
    condition: ({ actor, target }) => actor.foodStock >= 2 && (actor.relationships[target.id]?.trust ?? 0) >= 4,
    weight: ({ actor }) => 13 + actor.traits.empathy * 0.22,
  },

  // === INTRIGA, BOATO, CHANTAGEM & SABOTAGEM ===
  {
    id: 'pers_espalhar_boato',
    title: 'Calunia e boato maldoso',
    subkind: 'intriga',
    condition: ({ actor, target }) =>
      actor.traits.empathy <= 52 &&
      ((actor.relationships[target.id]?.grudge ?? 0) >= 18 || actor.traits.ambition >= 64),
    weight: ({ actor, target }) =>
      12 + actor.traits.ambition * 0.25 + actor.traits.charisma * 0.15 + (actor.relationships[target.id]?.grudge ?? 0) * 0.25,
  },
  {
    id: 'pers_chantagem_comida',
    title: 'Chantagem por suprimentos',
    subkind: 'intriga',
    condition: ({ actor, target }) =>
      actor.traits.empathy <= 42 && actor.traits.ambition >= 55 && target.foodStock >= 2,
    weight: ({ actor }) => 10 + actor.traits.ambition * 0.28 + actor.traits.aggressiveness * 0.2,
  },
  {
    id: 'pers_extorsao_intimidacao',
    title: 'Intimidacao e cobranca forcada',
    subkind: 'intriga',
    condition: ({ actor, target }) =>
      actor.traits.aggressiveness >= 62 && target.traits.courage < actor.traits.aggressiveness && target.foodStock >= 1,
    weight: ({ actor }) => 11 + actor.traits.aggressiveness * 0.3,
  },
  {
    id: 'pers_sabotagem_abrigo',
    title: 'Sabotagem silenciosa de abrigo',
    subkind: 'intriga',
    condition: ({ actor, target }) =>
      target.shelterLevel > 0 && (actor.relationships[target.id]?.grudge ?? 0) >= 35 && actor.traits.empathy <= 48,
    weight: ({ actor, target, hasFog }) =>
      9 + (actor.relationships[target.id]?.grudge ?? 0) * 0.3 + (hasFog ? 12 : 0),
  },
  {
    id: 'pers_provocacao_publica',
    title: 'Provocacao aberta diante do grupo',
    subkind: 'intriga',
    condition: ({ actor, target }) =>
      actor.traits.aggressiveness >= 54 && (actor.relationships[target.id]?.trust ?? 0) <= 5,
    weight: ({ actor }) => 12 + actor.traits.aggressiveness * 0.24 + actor.traits.courage * 0.14,
  },
  {
    id: 'pers_conspiracao_secreta',
    title: 'Conspiracao contra a lideranca vigente',
    subkind: 'intriga',
    condition: ({ actor, target, sameTribe, actorTribe }) =>
      Boolean(sameTribe && actorTribe && actorTribe.leaderId && actorTribe.leaderId !== actor.id && actorTribe.leaderId !== target.id) &&
      actor.traits.ambition >= 55 &&
      (actor.relationships[actorTribe!.leaderId!]?.trust ?? 0) <= 15,
    weight: ({ actor, actorTribe }) =>
      15 + actor.traits.ambition * 0.3 + (actorTribe?.governance === 'tirania' ? 24 : 0),
  },
  {
    id: 'pers_cisao_cla',
    title: 'Racha e fundacao de cla dissidente',
    subkind: 'intriga',
    condition: ({ actor, actorTribe, state }) =>
      Boolean(actorTribe && actorTribe.leaderId !== actor.id && actorTribe.memberIds.length >= 6 && state.tribes.length < 9) &&
      actor.traits.ambition >= 62 &&
      actor.traits.charisma >= 54 &&
      ((actor.relationships[actorTribe!.leaderId!]?.grudge ?? 0) >= 28 || actorTribe!.governance === 'tirania'),
    weight: ({ actor, actorTribe }) =>
      10 + actor.traits.ambition * 0.28 + (actorTribe?.governance === 'tirania' ? 22 : 0),
  },

  // === CONFRONTO LETAL, DUELO & ASSASSINATO ===
  {
    id: 'pers_duelo_honra',
    title: 'Duelo aberto por honra ou poder',
    subkind: 'letal',
    condition: ({ actor, target }) =>
      (actor.relationships[target.id]?.grudge ?? 0) >= 48 && actor.traits.courage >= 58 && actor.needs.health >= 55,
    weight: ({ actor, target }) =>
      8 + (actor.relationships[target.id]?.grudge ?? 0) * 0.25 + actor.traits.courage * 0.18,
  },
  {
    id: 'pers_emboscada_letal',
    title: 'Emboscada mortal contra rival',
    subkind: 'letal',
    condition: ({ actor, target, state }) => {
      const grudge = actor.relationships[target.id]?.grudge ?? 0;
      const isMarked = Boolean(state.laws.some((l) => l.effectType === 'inimigo_publico' && l.targetCharacterId === target.id));
      const isLeaderTarget = state.tribes.some((tr) => tr.leaderId === target.id && tr.governance === 'tirania');
      return (
        actor.needs.health >= 45 &&
        ((grudge >= 62 && actor.traits.aggressiveness >= 56 && actor.traits.empathy <= 48) ||
          (isMarked && actor.traits.aggressiveness >= 45) ||
          (isLeaderTarget && actor.traits.courage >= 60 && grudge >= 40))
      );
    },
    weight: ({ actor, target, hasFog, state }) => {
      const grudge = actor.relationships[target.id]?.grudge ?? 0;
      const isMarked = state.laws.some((l) => l.effectType === 'inimigo_publico' && l.targetCharacterId === target.id) ? 25 : 0;
      return 12 + grudge * 0.4 + actor.traits.aggressiveness * 0.25 + (hasFog ? 16 : 0) + isMarked;
    },
  },
  {
    id: 'pers_envenenamento_furtivo',
    title: 'Envenenamento silencioso de suprimentos',
    subkind: 'letal',
    condition: ({ actor, target, state }) => {
      const grudge = actor.relationships[target.id]?.grudge ?? 0;
      const knowsHerbs = state.discoveries.some((d) => d.id === 'ervas_medicinais');
      return (
        grudge >= 58 &&
        actor.traits.empathy <= 38 &&
        actor.traits.prudence >= 52 &&
        (knowsHerbs || actor.skills.medicine >= 35)
      );
    },
    weight: ({ actor, target }) =>
      10 + (actor.relationships[target.id]?.grudge ?? 0) * 0.35 + actor.skills.medicine * 0.22,
  },
  {
    id: 'pers_execucao_decreto',
    title: 'Execucao sumaria por decreto do lider',
    subkind: 'letal',
    condition: ({ actor, target, actorTribe, state }) => {
      if (!actorTribe || actorTribe.leaderId !== actor.id) return false;
      const isMarked = state.laws.some((l) => l.effectType === 'inimigo_publico' && l.targetCharacterId === target.id);
      const tyrantPunish = actorTribe.governance === 'tirania' && (actor.relationships[target.id]?.grudge ?? 0) >= 55;
      return isMarked || tyrantPunish;
    },
    weight: ({ actor }) => 18 + actor.traits.aggressiveness * 0.35,
  },

  // === DIPLOMACIA & GUERRA ENTRE CLAS ===
  {
    id: 'pers_emissario_paz',
    title: 'Envio de emissario para tregua entre clas',
    subkind: 'diplomacia',
    condition: ({ actorTribe, targetTribe, actor }) => {
      if (!actorTribe || !targetTribe || actorTribe.id === targetTribe.id) return false;
      const rel = actorTribe.relations?.[targetTribe.id];
      return Boolean(rel && (rel.status === 'tensao' || rel.status === 'guerra') && actor.traits.empathy >= 52);
    },
    weight: ({ actor }) => 16 + actor.skills.diplomacy * 0.35 + actor.traits.empathy * 0.25,
  },
  {
    id: 'pers_alianca_clas',
    title: 'Pacto de alianca entre tribos',
    subkind: 'diplomacia',
    condition: ({ actor, actorTribe, targetTribe }) => {
      if (!actorTribe || !targetTribe || actorTribe.id === targetTribe.id) return false;
      const rel = actorTribe.relations?.[targetTribe.id];
      return (!rel || rel.status === 'neutro') && actor.traits.charisma >= 56 && actor.traits.empathy >= 52;
    },
    weight: ({ actor }) => 10 + actor.traits.charisma * 0.28 + actor.skills.diplomacy * 0.25,
  },
  {
    id: 'pers_insulto_diplomatico',
    title: 'Incidente diplomatico entre tribos',
    subkind: 'guerra',
    condition: ({ actor, actorTribe, targetTribe }) =>
      Boolean(actorTribe && targetTribe && actorTribe.id !== targetTribe.id) &&
      actor.traits.aggressiveness >= 58,
    weight: ({ actor }) => 12 + actor.traits.aggressiveness * 0.3,
  },
  {
    id: 'pers_incursao_guerra_cla',
    title: 'Incursao armada contra cla inimigo',
    subkind: 'guerra',
    condition: ({ actor, actorTribe, targetTribe }) => {
      if (!actorTribe || !targetTribe || actorTribe.id === targetTribe.id) return false;
      const rel = actorTribe.relations?.[targetTribe.id];
      return Boolean(rel && rel.status === 'guerra' && actor.needs.health >= 50);
    },
    weight: ({ actor }) => 24 + actor.traits.courage * 0.3 + actor.traits.aggressiveness * 0.3,
  },
  {
    id: 'pers_saque_fronteira',
    title: 'Saque de suprimentos em choque tribal',
    subkind: 'guerra',
    condition: ({ actor, target, actorTribe, targetTribe }) => {
      if (!actorTribe || !targetTribe || actorTribe.id === targetTribe.id) return false;
      const rel = actorTribe.relations?.[targetTribe.id];
      return Boolean(rel && (rel.status === 'guerra' || rel.status === 'tensao') && target.foodStock >= 1);
    },
    weight: ({ actor }) => 15 + actor.traits.aggressiveness * 0.28,
  },
];
