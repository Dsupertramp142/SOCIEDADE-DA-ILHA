import type {
  ActionType,
  ActiveRule,
  IslandPresetId,
  PersonalityTraits,
  Sector,
  SectorId,
  TechId,
} from '../types/simulation';

export const FIRST_NAMES_M = [
  'Lucas', 'Roberto', 'Eduardo', 'Mateus', 'Rafael', 'Thiago', 'Gabriel', 'Bruno',
  'Leonardo', 'Felipe', 'Gustavo', 'Rodrigo', 'Daniel', 'Andre', 'Vinicius', 'Henrique',
  'Caio', 'Pedro', 'Joao', 'Marcos', 'Paulo', 'Ricardo', 'Diego', 'Sergio',
  'Fernando', 'Igor', 'Murilo', 'Samuel', 'Heitor', 'Otavio', 'Cesar', 'Artur',
  'Elias', 'Davi', 'Renan', 'Jonas', 'Vitor', 'Fabio', 'Alexandre', 'Marcelo',
  'Bernardo', 'Raul', 'Hugo', 'Nelson', 'Jorge', 'Tomas', 'Julio', 'Breno',
  'Enzo', 'Luan',
];

export const FIRST_NAMES_F = [
  'Mariana', 'Camila', 'Juliana', 'Fernanda', 'Beatriz', 'Larissa', 'Patricia', 'Aline',
  'Renata', 'Carolina', 'Helena', 'Sofia', 'Laura', 'Clara', 'Isabela', 'Amanda',
  'Vanessa', 'Bianca', 'Gabriela', 'Livia', 'Natalia', 'Tatiana', 'Raquel', 'Monica',
  'Valeria', 'Luciana', 'Simone', 'Regina', 'Teresa', 'Alice', 'Manuela', 'Cecilia',
  'Leticia', 'Debora', 'Flavia', 'Priscila', 'Sabrina', 'Estela', 'Cintia', 'Miriam',
  'Adriana', 'Elaine', 'Vera', 'Rosa', 'Joana', 'Olga', 'Maya', 'Nina',
  'Clarice', 'Diana',
];

export const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araujo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Pinto',
  'Cardoso', 'Teixeira', 'Correia', 'Moraes', 'Nunes', 'Campos', 'Vieira', 'Cavalcanti',
];

export const ORIGIN_ROLES = [
  'Pescador artesanal',
  'Medica de pronto-socorro',
  'Engenheiro civil',
  'Botanica',
  'Carpinteiro',
  'Advogada',
  'Comerciante',
  'Enfermeiro',
  'Professor de historia',
  'Ex-fuzileiro',
  'Chef de cozinha',
  'Biologa marinha',
  'Mecanico naval',
  'Jornalista',
  'Agricultor familiar',
  'Economista',
  'Guia de trilha',
  'Sociologa',
  'Operador de radio',
  'Artesa',
];

export const TRIBE_NAMES = [
  'Cla da Costa',
  'Povo da Nascente',
  'Guarda do Vale',
  'Alianca dos Recifes',
  'Filhos da Mare',
  'Conselho da Floresta',
  'Uniao do Sol',
  'Circulo do Abrigo',
  'Vanguarda Norte',
  'Irmandade da Rocha',
];

export const TRIBE_COLORS = [
  '#0F5E6B',
  '#B45309',
  '#2F6F4E',
  '#9A3412',
  '#3B4F7A',
  '#7C2D50',
  '#4D6B28',
  '#6B4226',
];

export const ACTION_LABELS: Record<ActionType, string> = {
  fish: 'Pesca nos recifes',
  gather: 'Coleta silvestre',
  hunt: 'Caca na floresta',
  fetch_water: 'Busca de agua potavel',
  build_shelter: 'Construcao de abrigo',
  farm: 'Cultivo agricola',
  mine_stone: 'Extracao de pedra e minerio',
  experiment: 'Pesquisa e experimentacao',
  trade: 'Troca e comercio',
  share_food: 'Partilha de alimentos',
  steal: 'Furto de suprimentos',
  attack: 'Confronto fisico',
  assassinate: 'Emboscada mortal',
  clan_war: 'Incursao de guerra tribal',
  treat_sick: 'Cuidados medicos',
  socialize: 'Articulacao e interacao social',
  propose_law: 'Decreto e criacao de lei',
  rebel: 'Contestacao ou golpe politico',
  explore_nature: 'Exploracao e achados no bioma',
  solo_impulse: 'Iniciativa pessoal autonoma',
  rest: 'Descanso e recuperacao',
};

export type TechSpec = {
  id: TechId;
  name: string;
  description: string;
  effectSummary: string;
  xpField: 'survival' | 'fishing' | 'foraging' | 'building' | 'medicine' | 'craft';
  xpThreshold: number;
  requiredTech?: TechId;
  affinityRoles: string[];
};

export const TECH_CATALOG: TechSpec[] = [
  {
    id: 'fogueira',
    name: 'Fogueira e Cozinha',
    description: 'Dominio controlado do fogo para preparo de alimentos e protecao noturna.',
    effectSummary: 'Reduz desgaste por fome e protege contra frio leve.',
    xpField: 'survival',
    xpThreshold: 14,
    affinityRoles: ['Chef de cozinha', 'Guia de trilha', 'Ex-fuzileiro'],
  },
  {
    id: 'ferramentas_pedra',
    name: 'Ferramentas de Pedra',
    description: 'Lascamento de rochas para criar machados, pontas de lanca e raspadores.',
    effectSummary: 'Aumenta rendimento na coleta, caca e construcao usando pedra finita.',
    xpField: 'craft',
    xpThreshold: 20,
    affinityRoles: ['Artesa', 'Carpinteiro', 'Mecanico naval', 'Engenheiro civil'],
  },
  {
    id: 'abrigo_solido',
    name: 'Abrigos Reforcados',
    description: 'Tecnicas estruturais de cobertura contra tempestades e invernos severos.',
    effectSummary: 'Permite elevar abrigos ao nivel maximo com menor gasto de madeira.',
    xpField: 'building',
    xpThreshold: 24,
    requiredTech: 'fogueira',
    affinityRoles: ['Engenheiro civil', 'Carpinteiro', 'Mecanico naval'],
  },
  {
    id: 'rede_pesca',
    name: 'Rede de Pesca e Canoa',
    description: 'Trancado de fibras e embarcacao leve para alcancar cardumes em aguas fundas.',
    effectSummary: 'Quebra o teto primitivo da pesca nos recifes (+140% captura).',
    xpField: 'fishing',
    xpThreshold: 28,
    requiredTech: 'ferramentas_pedra',
    affinityRoles: ['Pescador artesanal', 'Biologa marinha', 'Mecanico naval'],
  },
  {
    id: 'ervas_medicinais',
    name: 'Medicina e Ervas',
    description: 'Catalogacao de plantas da ilha e protocolos de higiene para tratar febres.',
    effectSummary: 'Multiplica chance de cura de doencas e reduz mortalidade.',
    xpField: 'medicine',
    xpThreshold: 24,
    affinityRoles: ['Medica de pronto-socorro', 'Enfermeiro', 'Botanica'],
  },
  {
    id: 'agricultura',
    name: 'Agricultura no Vale',
    description: 'Cultivo planejado de raizes e sementes ferteis sem depender da coleta silvestre.',
    effectSummary: 'Libera lavouras sustentaveis no Vale Fertil para alimentar grandes populacoes.',
    xpField: 'foraging',
    xpThreshold: 34,
    requiredTech: 'ferramentas_pedra',
    affinityRoles: ['Botanica', 'Agricultor familiar', 'Biologa marinha'],
  },
  {
    id: 'armazem_poco',
    name: 'Armazem e Poco Artesiano',
    description: 'Silos protegidos contra deterioracao e escavacao de lencol freatico.',
    effectSummary: 'Amplia estoque pessoal e abre fonte secundaria de agua.',
    xpField: 'building',
    xpThreshold: 40,
    requiredTech: 'abrigo_solido',
    affinityRoles: ['Engenheiro civil', 'Carpinteiro', 'Economista'],
  },
  {
    id: 'metalurgia',
    name: 'Fundicao e Metalurgia',
    description: 'Forja basica de minerio extraido para ferramentas duraveis e defesa.',
    effectSummary: 'Eleva produtividade geral e poder defensivo das tribos.',
    xpField: 'craft',
    xpThreshold: 55,
    requiredTech: 'armazem_poco',
    affinityRoles: ['Mecanico naval', 'Engenheiro civil', 'Artesa'],
  },
];

export function classifyArchetype(t: PersonalityTraits): string {
  if (t.charisma >= 68 && t.ambition >= 65 && t.courage >= 55) return 'Lider Nato';
  if (t.empathy >= 72 && t.charisma >= 60 && t.aggressiveness <= 42) return 'Diplomatico';
  if (t.ambition >= 72 && t.empathy <= 38) return 'Oportunista';
  if (t.aggressiveness >= 72 && t.courage >= 60) return 'Combatente';
  if (t.prudence >= 72 && t.aggressiveness <= 45) return 'Sobrevivente Cauteloso';
  if (t.empathy >= 70 && t.prudence >= 55) return 'Protetor';
  if (t.courage >= 72 && t.ambition >= 55) return 'Explorador';
  if (t.charisma >= 68) return 'Articulador';
  return 'Pragmatico';
}

export const ISLAND_PRESETS: Record<
  IslandPresetId,
  {
    name: string;
    subtitle: string;
    foodMultiplier: number;
    waterMultiplier: number;
    singleWater: boolean;
    initialClimate: 'normal' | 'frio_extremo';
  }
> = {
  equilibrada: {
    name: 'Ilha Equilibrada',
    subtitle: 'Recursos finitos calibrados para ~3 anos, agua doce e espaco para evoluir.',
    foodMultiplier: 1.0,
    waterMultiplier: 1.0,
    singleWater: false,
    initialClimate: 'normal',
  },
  escassa: {
    name: 'Ilha Escassa',
    subtitle: 'Reservas finitas menores; pressiona cooperacao, disputas ou inovacao precoce.',
    foodMultiplier: 0.65,
    waterMultiplier: 0.72,
    singleWater: false,
    initialClimate: 'normal',
  },
  fonte_unica: {
    name: 'Fonte Unica de Agua',
    subtitle: 'Toda a agua potavel concentra-se na Nascente Central.',
    foodMultiplier: 0.95,
    waterMultiplier: 0.78,
    singleWater: true,
    initialClimate: 'normal',
  },
  inverno_rigoroso: {
    name: 'Ilha Boreal Fria',
    subtitle: 'Clima rigoroso desde o Dia 1; exige fogo e abrigos rapidamente.',
    foodMultiplier: 0.72,
    waterMultiplier: 0.9,
    singleWater: false,
    initialClimate: 'frio_extremo',
  },
};

export function createInitialSectors(presetId: IslandPresetId): Record<SectorId, Sector> {
  const preset = ISLAND_PRESETS[presetId];
  const fm = preset.foodMultiplier;
  const wm = preset.waterMultiplier;

  const mkSector = (base: Omit<Sector, 'wildFoodInitial' | 'looseWoodInitial' | 'stoneInitial' | 'oreInitial' | 'rareHerbsInitial'>): Sector => ({
    ...base,
    wildFoodInitial: base.wildFoodFinite,
    looseWoodInitial: base.looseWoodFinite,
    stoneInitial: base.stoneFinite,
    oreInitial: base.oreFinite,
    rareHerbsInitial: base.rareHerbsFinite,
  });

  return {
    praia: mkSector({
      id: 'praia',
      name: 'Praia do Desembarque',
      description: 'Area inicial do naufragio com cocos e madeira trazida pela mare (finitos).',
      wildFoodFinite: Math.round(280 * fm),
      looseWoodFinite: Math.round(180 * fm),
      stoneFinite: 65,
      oreFinite: 0,
      rareHerbsFinite: 15,
      renewableFood: 18,
      renewableFoodCapacity: 24,
      renewableFoodRegenDaily: 1,
      waterAvailable: preset.singleWater ? 0 : Math.round(35 * wm),
      waterCapacity: preset.singleWater ? 0 : Math.round(50 * wm),
      waterRegenDaily: preset.singleWater ? 0 : Math.max(2, Math.round(5 * wm)),
      farmPlotsDeveloped: 0,
      wellBuilt: false,
      dangerLevel: 15,
      controllingTribeId: null,
    }),
    fonte: mkSector({
      id: 'fonte',
      name: 'Nascente Central',
      description: 'Principal reserva de agua doce e pedras polidas. Ponto disputado.',
      wildFoodFinite: Math.round(260 * fm),
      looseWoodFinite: Math.round(210 * fm),
      stoneFinite: 210,
      oreFinite: 40,
      rareHerbsFinite: 45,
      renewableFood: 20,
      renewableFoodCapacity: 28,
      renewableFoodRegenDaily: 2,
      waterAvailable: Math.round((preset.singleWater ? 250 : 210) * wm),
      waterCapacity: Math.round((preset.singleWater ? 300 : 260) * wm),
      waterRegenDaily: Math.round((preset.singleWater ? 32 : 26) * wm),
      farmPlotsDeveloped: 0,
      wellBuilt: false,
      dangerLevel: 20,
      controllingTribeId: null,
    }),
    floresta: mkSector({
      id: 'floresta',
      name: 'Floresta Alta',
      description: 'Madeira densa, ervas medicinais, pedra bruta e veios de minerio.',
      wildFoodFinite: Math.round(420 * fm),
      looseWoodFinite: Math.round(560 * fm),
      stoneFinite: 240,
      oreFinite: 190,
      rareHerbsFinite: 130,
      renewableFood: 28,
      renewableFoodCapacity: 38,
      renewableFoodRegenDaily: 2,
      waterAvailable: preset.singleWater ? 0 : Math.round(60 * wm),
      waterCapacity: preset.singleWater ? 0 : Math.round(85 * wm),
      waterRegenDaily: preset.singleWater ? 0 : Math.max(3, Math.round(7 * wm)),
      farmPlotsDeveloped: 0,
      wellBuilt: false,
      dangerLevel: 38,
      controllingTribeId: null,
    }),
    recifes: mkSector({
      id: 'recifes',
      name: 'Costa dos Recifes',
      description: 'Pesca costeira limitada ate que criem redes e canoas.',
      wildFoodFinite: Math.round(450 * fm),
      looseWoodFinite: Math.round(120 * fm),
      stoneFinite: 130,
      oreFinite: 30,
      rareHerbsFinite: 20,
      renewableFood: 38,
      renewableFoodCapacity: 52,
      renewableFoodRegenDaily: 3,
      waterAvailable: 0,
      waterCapacity: 0,
      waterRegenDaily: 0,
      farmPlotsDeveloped: 0,
      wellBuilt: false,
      dangerLevel: 28,
      controllingTribeId: null,
    }),
    vale: mkSector({
      id: 'vale',
      name: 'Vale Fertil',
      description: 'Solo profundo pronto para agricultura quando alguem descobrir o cultivo.',
      wildFoodFinite: Math.round(480 * fm),
      looseWoodFinite: Math.round(330 * fm),
      stoneFinite: 110,
      oreFinite: 100,
      rareHerbsFinite: 75,
      renewableFood: 32,
      renewableFoodCapacity: 44,
      renewableFoodRegenDaily: 3,
      waterAvailable: preset.singleWater ? 0 : Math.round(85 * wm),
      waterCapacity: preset.singleWater ? 0 : Math.round(115 * wm),
      waterRegenDaily: preset.singleWater ? 0 : Math.max(4, Math.round(9 * wm)),
      farmPlotsDeveloped: 0,
      wellBuilt: false,
      dangerLevel: 12,
      controllingTribeId: null,
    }),
  };
}

export const QUICK_RULE_PRESETS: Array<{
  label: string;
  prompt: string;
  build: (year: number) => Omit<ActiveRule, 'id'>;
}> = [
  {
    label: 'Apenas 1 fonte de agua',
    prompt: 'Quero que a ilha tenha apenas uma fonte de agua potavel',
    build: (year) => ({
      title: 'Fonte Unica de Agua',
      originalPrompt: 'Quero que a ilha tenha apenas uma fonte de agua potavel',
      category: 'ambiente',
      durationYears: null,
      remainingDays: null,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Seca fontes secundarias; a Nascente Central vira o unico ponto natural de agua.',
      modifiers: {
        worldModifiers: {
          singleWaterSource: true,
          waterRegenMultiplier: 0.72,
          foodRegenMultiplier: 1,
          climateSeverity: 'normal',
          shelterDamageRate: 0,
          diseaseOutbreak: null,
        },
        societyModifiers: {},
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    }),
  },
  {
    label: 'Roubar e permitido',
    prompt: 'Roubar e permitido na ilha sem punicao',
    build: (year) => ({
      title: 'Furto Permitido',
      originalPrompt: 'Roubar e permitido na ilha sem punicao',
      category: 'lei',
      durationYears: null,
      remainingDays: null,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Zera o medo de punicao legal para furtos e aumenta o incentivo a tomar estoque alheio.',
      modifiers: {
        worldModifiers: {},
        societyModifiers: {
          theftAllowed: true,
          actionScoreOffsets: { steal: 22 },
        },
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    }),
  },
  {
    label: 'Exilar mais pobre por ano',
    prompt: 'Todo ano a pessoa mais pobre e mandada embora da ilha',
    build: (year) => ({
      title: 'Exilio Anual do Mais Pobre',
      originalPrompt: 'Todo ano a pessoa mais pobre e mandada embora da ilha',
      category: 'ritual',
      durationYears: null,
      remainingDays: null,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Ao fim de cada ano, o habitante adulto com menor reserva de alimento e exilado.',
      modifiers: {
        worldModifiers: {},
        societyModifiers: {
          privatePropertyStrict: true,
        },
        annualTrigger: {
          type: 'exile_poorest',
          minPopulation: 6,
          description: 'O habitante vivo com menor reserva de comida e expulso ao fim de cada ano.',
        },
      },
    }),
  },
  {
    label: 'Inverno rigoroso (2 anos)',
    prompt: 'Um inverno rigoroso atinge a ilha por 2 anos',
    build: (year) => ({
      title: 'Inverno Rigoroso',
      originalPrompt: 'Um inverno rigoroso atinge a ilha por 2 anos',
      category: 'catastrofe',
      durationYears: 2,
      remainingDays: 720,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Reduz regeneracao basica de alimentos em 55% e castiga quem nao tem abrigo ou fogo.',
      modifiers: {
        worldModifiers: {
          foodRegenMultiplier: 0.45,
          waterRegenMultiplier: 0.85,
          climateSeverity: 'frio_extremo',
        },
        societyModifiers: {
          actionScoreOffsets: { build_shelter: 22 },
        },
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    }),
  },
  {
    label: 'Febre desconhecida',
    prompt: 'Uma nova doenca contagiosa desconhecida comeca a se espalhar',
    build: (year) => ({
      title: 'Surto de Febre Cinzenta',
      originalPrompt: 'Uma nova doenca contagiosa desconhecida comeca a se espalhar',
      category: 'catastrofe',
      durationYears: 3,
      remainingDays: 1080,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Introduz agente biologico desconhecido; medicos ou ervas medicinais aceleram a cura.',
      modifiers: {
        worldModifiers: {
          diseaseOutbreak: {
            name: 'Febre Cinzenta',
            contagiousness: 0.36,
            lethality: 0.14,
            targetBias: 'todos',
          },
        },
        societyModifiers: {},
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    }),
  },
  {
    label: 'Divisao igualitaria',
    prompt: 'Todos devem dividir igualmente os alimentos produzidos',
    build: (year) => ({
      title: 'Partilha Obrigatoria',
      originalPrompt: 'Todos devem dividir igualmente os alimentos produzidos',
      category: 'economia',
      durationYears: null,
      remainingDays: null,
      appliedYear: year,
      appliedByAI: false,
      explanation: 'Redistribui excedentes de alimento entre os habitantes todos os meses.',
      modifiers: {
        worldModifiers: {},
        societyModifiers: {
          forcedEqualSharing: true,
          actionScoreOffsets: { share_food: 18 },
        },
        annualTrigger: { type: 'none', minPopulation: 5, description: '' },
      },
    }),
  },
];
