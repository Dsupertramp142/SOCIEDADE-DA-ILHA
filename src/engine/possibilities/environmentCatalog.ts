import type { EnvironmentOccurrence } from './catalogTypes';

export const ENVIRONMENT_OCCURRENCES: EnvironmentOccurrence[] = [
  // === PRAIA DO DESEMBARQUE ===
  {
    id: 'env_destrocos_metal',
    title: 'Destrocos do naufragio na areia',
    polarity: 'bom',
    biomes: ['praia'],
    condition: () => true,
    weight: ({ actor }) => 14 + actor.traits.courage * 0.14,
  },
  {
    id: 'env_mariscos_mare',
    title: 'Banco de mariscos na mare baixa',
    polarity: 'bom',
    biomes: ['praia', 'recifes'],
    condition: () => true,
    weight: ({ actor }) => 16 + actor.skills.foraging * 0.18,
  },
  {
    id: 'env_madeira_deriva',
    title: 'Troncos trazidos pela correnteza',
    polarity: 'bom',
    biomes: ['praia'],
    condition: () => true,
    weight: ({ actor }) => 14 + actor.skills.building * 0.2,
  },
  {
    id: 'env_atolamento_mare',
    title: 'Surpresa da mare alta na costa',
    polarity: 'ruim',
    biomes: ['praia', 'recifes'],
    condition: () => true,
    weight: ({ actor }) => Math.max(4, 14 - actor.traits.prudence * 0.1),
  },

  // === COSTA DOS RECIFES ===
  {
    id: 'env_poco_cardume',
    title: 'Piscina natural repleta de peixes',
    polarity: 'bom',
    biomes: ['recifes'],
    condition: () => true,
    weight: ({ actor }) => 15 + actor.skills.fishing * 0.22,
  },
  {
    id: 'env_escorregao_coral',
    title: 'Corte profundo em rochas e corais',
    polarity: 'ruim',
    biomes: ['recifes'],
    condition: () => true,
    weight: ({ actor, hasTools }) => Math.max(3, (hasTools ? 8 : 13) - actor.traits.prudence * 0.08),
  },
  {
    id: 'env_sal_marinho',
    title: 'Deposito de sal para conservar comida',
    polarity: 'bom',
    biomes: ['recifes', 'praia'],
    condition: () => true,
    weight: ({ actor }) => 10 + actor.traits.prudence * 0.2,
  },

  // === NASCENTE CENTRAL ===
  {
    id: 'env_olho_dagua',
    title: 'Veio subterraneo de agua cristalina',
    polarity: 'bom',
    biomes: ['fonte', 'vale'],
    condition: () => true,
    weight: ({ actor }) => 14 + actor.skills.foraging * 0.18,
  },
  {
    id: 'env_barro_argila',
    title: 'Jazida de argila para abrigos e vasos',
    polarity: 'bom',
    biomes: ['fonte', 'vale'],
    condition: () => true,
    weight: ({ actor }) => 12 + actor.skills.building * 0.2,
  },
  {
    id: 'env_mosquitos_charco',
    title: 'Picadas e febre perto das aguas paradas',
    polarity: 'ruim',
    biomes: ['fonte'],
    condition: () => true,
    weight: ({ hasMedicineTech }) => (hasMedicineTech ? 5 : 11),
  },

  // === FLORESTA ALTA ===
  {
    id: 'env_colmeia_silvestre',
    title: 'Colmeia de mel energetico nas arvores',
    polarity: 'bom',
    biomes: ['floresta'],
    condition: () => true,
    weight: ({ actor }) => 13 + actor.traits.courage * 0.16,
  },
  {
    id: 'env_clareira_ervas',
    title: 'Clareira intacta de ervas curativas',
    polarity: 'bom',
    biomes: ['floresta', 'vale'],
    condition: () => true,
    weight: ({ actor }) => 12 + actor.skills.medicine * 0.24 + actor.skills.foraging * 0.14,
  },
  {
    id: 'env_fruto_toxico',
    title: 'Ingestao de fruto desconhecido toxico',
    polarity: 'ruim',
    biomes: ['floresta', 'vale'],
    condition: ({ hasMedicineTech }) => !hasMedicineTech,
    weight: ({ actor }) => Math.max(3, 13 - actor.skills.foraging * 0.1),
  },
  {
    id: 'env_ataque_peconhento',
    title: 'Picada de animal peconhento na mata',
    polarity: 'ruim',
    biomes: ['floresta'],
    condition: () => true,
    weight: ({ hasFire }) => (hasFire ? 6 : 12),
  },
  {
    id: 'env_resina_inflamavel',
    title: 'Resina vegetal util para tochas e fogo',
    polarity: 'bom',
    biomes: ['floresta'],
    condition: () => true,
    weight: ({ actor }) => 12 + actor.traits.prudence * 0.15,
  },

  // === VALE FERTIL ===
  {
    id: 'env_veio_silex_minerio',
    title: 'Afloramento rico de silex e minerio',
    polarity: 'bom',
    biomes: ['vale', 'floresta'],
    condition: () => true,
    weight: ({ actor }) => 13 + actor.skills.building * 0.2,
  },
  {
    id: 'env_raizes_nutritivas',
    title: 'Banco oculto de tuberculos no solo macio',
    polarity: 'bom',
    biomes: ['vale'],
    condition: () => true,
    weight: ({ actor }) => 15 + actor.skills.foraging * 0.22,
  },
  {
    id: 'env_desabamento_pedra',
    title: 'Deslizamento leve de cascalho na encosta',
    polarity: 'ruim',
    biomes: ['vale', 'floresta'],
    condition: () => true,
    weight: ({ hasTools }) => (hasTools ? 6 : 10),
  },

  // === MULTIBIOMA ===
  {
    id: 'env_incendio_abrigo',
    title: 'Faisca mal contida danifica abrigo proximo',
    polarity: 'ruim',
    biomes: ['praia', 'fonte', 'floresta', 'vale'],
    condition: ({ actor, hasFire }) => hasFire && actor.shelterLevel > 0,
    weight: ({ actor }) => Math.max(2, 9 - actor.traits.prudence * 0.08),
  },
  {
    id: 'env_atalho_seguro',
    title: 'Mapeamento de trilha rapida entre setores',
    polarity: 'bom',
    biomes: ['praia', 'fonte', 'floresta', 'recifes', 'vale'],
    condition: () => true,
    weight: ({ actor }) => 11 + actor.traits.courage * 0.15,
  },
];
