import type { SoloOccurrence } from './catalogTypes';

export const SOLO_OCCURRENCES: SoloOccurrence[] = [
  {
    id: 'solo_esconderijo_secreto',
    title: 'Esconderijo secreto de racoes',
    subkind: 'ambicao',
    condition: ({ actor }) => actor.foodStock >= 3 && actor.traits.prudence + actor.traits.ambition >= 110,
    weight: ({ actor }) => 14 + actor.traits.ambition * 0.25 + (100 - actor.traits.empathy) * 0.15,
  },
  {
    id: 'solo_recuperar_esconderijo',
    title: 'Resgate do proprio esconderijo secreto',
    subkind: 'ambicao',
    condition: ({ actor }) => (actor.hiddenFoodStash ?? 0) > 0 && actor.needs.hunger >= 55,
    weight: () => 40,
  },
  {
    id: 'solo_treino_combate',
    title: 'Treinamento solitario de forca e defesa',
    subkind: 'ambicao',
    condition: ({ actor }) => actor.needs.health >= 65 && actor.traits.courage + actor.traits.aggressiveness >= 105,
    weight: ({ actor }) => 12 + actor.traits.courage * 0.25 + actor.traits.aggressiveness * 0.2,
  },
  {
    id: 'solo_obsessao_rival',
    title: 'Observacao silenciosa e rancor contra rival',
    subkind: 'mente',
    condition: ({ actor }) =>
      Object.values(actor.relationships).some((r) => r.grudge >= 30) && actor.traits.empathy <= 58,
    weight: ({ actor }) => 12 + actor.traits.aggressiveness * 0.24,
  },
  {
    id: 'solo_vigilia_noturna',
    title: 'Vigilia voluntaria protegendo o acampamento',
    subkind: 'ambicao',
    condition: ({ actor }) => actor.traits.empathy >= 58 || actor.traits.prudence >= 62,
    weight: ({ actor }) => 12 + actor.traits.prudence * 0.2 + actor.traits.empathy * 0.2,
  },
  {
    id: 'solo_migracao_exploradora',
    title: 'Mudanca espontanea por impulso explorador',
    subkind: 'exploracao',
    condition: ({ actor }) => actor.needs.hunger < 68 && actor.traits.courage >= 52,
    weight: ({ actor, localCount }) => 10 + actor.traits.courage * 0.24 + (localCount > 24 ? 14 : 0),
  },
  {
    id: 'solo_ritual_supersticioso',
    title: 'Ritual solitario diante das incertezas da ilha',
    subkind: 'ritual',
    condition: ({ actor }) => actor.needs.fear >= 18 || actor.memories.some((m) => m.impact === 'trauma'),
    weight: ({ actor }) => 10 + actor.needs.fear * 0.3,
  },
  {
    id: 'solo_luto_isolamento',
    title: 'Retiro de luto e reflexao na costa',
    subkind: 'mente',
    condition: ({ actor }) => actor.memories.some((m) => m.impact === 'trauma' || m.impact === 'negativo'),
    weight: ({ actor }) => 9 + actor.traits.empathy * 0.16,
  },
  {
    id: 'solo_entalhe_totem',
    title: 'Entalhe de marco territorial do cla',
    subkind: 'ritual',
    condition: ({ actor, tribe }) => Boolean(tribe) && actor.traits.ambition >= 48,
    weight: ({ actor }) => 11 + actor.traits.ambition * 0.2,
  },
  {
    id: 'solo_estudo_estrelas_clima',
    title: 'Observacao dos ventos e sinais climaticos',
    subkind: 'exploracao',
    condition: ({ actor }) => actor.traits.prudence >= 55,
    weight: ({ actor }) => 11 + actor.traits.prudence * 0.24,
  },
  {
    id: 'solo_desabafo_rebelde',
    title: 'Agitacao solitaria contra ordens injustas',
    subkind: 'mente',
    condition: ({ actor, tribe }) => Boolean(tribe && tribe.governance === 'tirania' && tribe.leaderId !== actor.id),
    weight: ({ actor }) => 16 + actor.traits.courage * 0.25,
  },
];
