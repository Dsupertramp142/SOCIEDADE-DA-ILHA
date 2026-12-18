import type { SimulationState } from '../../types/simulation';
import type { EmergentLawBlueprint } from './catalogTypes';

function getIncidentTotals(state: SimulationState) {
  const curConflicts = state.currentYearTracker?.conflicts ?? 0;
  const curThefts = state.currentYearTracker?.thefts ?? 0;
  const pastConflicts = state.yearlySnapshots.reduce((s, y) => s + y.conflictsThisYear, 0);
  const pastThefts = state.yearlySnapshots.reduce((s, y) => s + y.theftsThisYear, 0);
  return {
    conflicts: curConflicts + pastConflicts,
    thefts: curThefts + pastThefts,
  };
}

export const EMERGENT_LAWS_CATALOG: EmergentLawBlueprint[] = [
  // === COOPERATIVAS & ORDEM ===
  {
    effectType: 'nao_agressao',
    category: 'ordem',
    titleTemplate: 'Pacto de Nao-Agressao',
    descriptionTemplate: 'Pune furtos e agressoes fisicas com perda de prestigio e retaliacao comunitaria.',
    minTribeSize: 4,
    minEmpathy: 50,
    condition: (_actor, state) => {
      const { conflicts, thefts } = getIncidentTotals(state);
      return conflicts + thefts >= 2;
    },
    weight: (actor, state) => {
      const { conflicts, thefts } = getIncidentTotals(state);
      return 12 + actor.traits.empathy * 0.35 + actor.traits.prudence * 0.25 + (conflicts + thefts) * 2.5;
    },
  },
  {
    effectType: 'partilha_escassez',
    category: 'cooperativa',
    titleTemplate: 'Lei da Partilha na Escassez',
    descriptionTemplate: 'Redistribui excedentes de comida para habitantes famintos quando as reservas apertam.',
    minTribeSize: 4,
    minEmpathy: 58,
    condition: (_actor, state) =>
      state.characters.filter((c) => c.status === 'vivo' && c.needs.hunger > 55).length >= 6,
    weight: (actor, state) => {
      const hungryCount = state.characters.filter((c) => c.status === 'vivo' && c.needs.hunger > 55).length;
      return 8 + actor.traits.empathy * 0.4 + hungryCount * 1.4;
    },
  },
  {
    effectType: 'protecao_medica',
    category: 'cooperativa',
    titleTemplate: 'Protocolo de Cuidado aos Enfermos',
    descriptionTemplate: 'Garante assistencia e partilha de ervas aos feridos e doentes.',
    minTribeSize: 4,
    minEmpathy: 54,
    condition: (_actor, state) =>
      state.characters.filter((c) => c.status === 'vivo' && (c.sickDays > 0 || c.needs.health < 55)).length >= 2,
    weight: (actor, state) => {
      const sick = state.characters.filter((c) => c.status === 'vivo' && (c.sickDays > 0 || c.needs.health < 55)).length;
      return 8 + actor.skills.medicine * 0.45 + sick * 4;
    },
  },

  // === TIRANIA, AUTOCRACIA & BENEFICIO PROPRIO ===
  {
    effectType: 'tributo_soberano',
    category: 'tirania',
    titleTemplate: 'Tributo ao Soberano',
    descriptionTemplate: 'Todo subordinado entrega parte de sua coleta diaria para o estoque pessoal do lider.',
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    minAmbition: 64,
    maxEmpathy: 50,
    weight: (actor, _state, tribe) =>
      tribe && tribe.leaderId === actor.id
        ? 20 + actor.traits.ambition * 0.45 + (100 - actor.traits.empathy) * 0.35
        : 0,
  },
  {
    effectType: 'privilegio_elite',
    category: 'tirania',
    titleTemplate: 'Privilegio da Mesa Real',
    descriptionTemplate: 'Garante ao lider e aliados proximos prioridade absoluta em comida e descanso.',
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    minAmbition: 60,
    maxEmpathy: 52,
    weight: (actor, _state, tribe) =>
      tribe && tribe.leaderId === actor.id ? 16 + actor.traits.ambition * 0.38 : 0,
  },
  {
    effectType: 'monopolio_setor',
    category: 'tirania',
    titleTemplate: 'Dominio Fechado do Cla',
    descriptionTemplate: 'Proibe estranhos de explorar o territorio-base do cla sob risco de ataque imediato.',
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    minAggression: 52,
    weight: (actor, _state, tribe) =>
      tribe && tribe.leaderId === actor.id
        ? 14 + actor.traits.aggressiveness * 0.35 + actor.traits.ambition * 0.25
        : 0,
  },

  // === RANCOR & PERSEGUICAO ===
  {
    effectType: 'inimigo_publico',
    category: 'rancor',
    titleTemplate: 'Decreto de Inimigo Publico',
    descriptionTemplate: 'Marca um rival detestado como alvo livre de perseguicao e proibicao de ajuda.',
    requiresHighGrudge: true,
    minTribeSize: 4,
    maxEmpathy: 56,
    condition: (actor, _state, tribe) => {
      if (!tribe || (tribe.leaderId !== actor.id && actor.traits.charisma < 68)) return false;
      const maxGrudge = Math.max(0, ...Object.values(actor.relationships).map((r) => r.grudge));
      return maxGrudge >= 56;
    },
    weight: (actor, _state, tribe) => {
      const maxGrudge = Math.max(0, ...Object.values(actor.relationships).map((r) => r.grudge));
      if (maxGrudge < 56) return 0;
      return (tribe?.leaderId === actor.id ? 26 : 12) + maxGrudge * 0.45 + actor.traits.aggressiveness * 0.25;
    },
  },
  {
    effectType: 'pena_exilio',
    category: 'rancor',
    titleTemplate: 'Codigo Implacavel do Exilio',
    descriptionTemplate: 'Ladroes reincidentes ou desertores sao banidos em definitivo da ilha.',
    minTribeSize: 4,
    minAggression: 50,
    maxEmpathy: 55,
    condition: (actor, state, tribe) => {
      if (!tribe || (tribe.leaderId !== actor.id && actor.traits.charisma < 66)) return false;
      const { conflicts, thefts } = getIncidentTotals(state);
      return thefts >= 2 || conflicts >= 3;
    },
    weight: (actor, state) => {
      const { thefts } = getIncidentTotals(state);
      return 10 + actor.traits.aggressiveness * 0.25 + thefts * 2.2;
    },
  },

  // === CAPRICHO, PARANOIA & "REIS MALUCOS" ===
  {
    effectType: 'obra_forcada',
    category: 'capricho',
    titleTemplate: 'Obra Forcada do Soberano',
    descriptionTemplate: 'Exige que membros trabalhem em abrigos e extracao para grandeza do chefe antes do descanso.',
    requiresMadnessOrPower: true,
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    minAmbition: 62,
    maxEmpathy: 48,
    weight: (actor, _state, tribe) =>
      tribe && tribe.leaderId === actor.id
        ? 14 + actor.traits.ambition * 0.4 + (tribe.governance === 'tirania' ? 18 : 0)
        : 0,
  },
  {
    effectType: 'expulsar_doentes',
    category: 'capricho',
    titleTemplate: 'Decreto de Banimento dos Enfermos',
    descriptionTemplate: 'Lideranca paranoica expulsa doentes para a margem da ilha para evitar desgaste.',
    requiresMadnessOrPower: true,
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    maxEmpathy: 42,
    condition: (_actor, state) =>
      state.characters.filter((c) => c.status === 'vivo' && (c.sickDays > 0 || c.needs.health < 45)).length >= 2,
    weight: (actor, state, tribe) => {
      const sick = state.characters.filter((c) => c.status === 'vivo' && (c.sickDays > 0 || c.needs.health < 45)).length;
      if (!tribe || tribe.leaderId !== actor.id || sick < 2) return 0;
      return 12 + sick * 5 + (100 - actor.traits.empathy) * 0.35;
    },
  },
  {
    effectType: 'toque_recolher',
    category: 'capricho',
    titleTemplate: 'Toque de Recolher e Vigilancia',
    descriptionTemplate: 'Restringe encontros sociais abertos e deslocamentos por paranoia do poder.',
    requiresMadnessOrPower: true,
    requiresLeaderOrTyrant: true,
    minTribeSize: 5,
    maxEmpathy: 52,
    condition: (actor, state, tribe) => {
      const { conflicts } = getIncidentTotals(state);
      return Boolean(tribe && tribe.leaderId === actor.id && (conflicts >= 2 || actor.needs.fear >= 35 || tribe.governance === 'tirania'));
    },
    weight: (actor, _state, tribe) =>
      tribe && tribe.leaderId === actor.id
        ? 10 + actor.needs.fear * 0.45 + actor.traits.ambition * 0.25
        : 0,
  },
];

