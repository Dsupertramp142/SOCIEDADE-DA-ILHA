import type { Character, Sector, StoryTone, TechnologyDiscovery } from '../types/simulation';

export function buildDeathStory(
  char: Character,
  sector: Sector,
  cause: string,
  day: number,
  month: number,
  year: number
): { story: string; tone: StoryTone } {
  const familyCount = char.childrenIds.length + (char.spouseId ? 1 : 0);
  const familyNote =
    familyCount > 0
      ? ` Deixa ${char.childrenIds.length} filho(s)${char.spouseId ? ' e conjuge' : ''} na ilha.`
      : '';

  if (char.traits.empathy >= 68) {
    return {
      tone: 'triste',
      story: `No Dia ${day} do Mes ${month} (Ano ${year}), ${char.name} nao resistiu aos ${char.age} anos em ${sector.name} (${cause.toLowerCase()}). Conhecido(a) como ${char.originRole.toLowerCase()} de coracao empatico, sua ausencia deixa um vazio profundo entre os companheiros.${familyNote}`,
    };
  }
  if (char.traits.ambition >= 68) {
    return {
      tone: 'dramatico',
      story: `Os planos de ${char.name} foram interrompidos no Ano ${year} (${cause.toLowerCase()}). Aos ${char.age} anos, apos tentar conquistar espaco em ${sector.name}, sua morte altera imediatamente o equilibrio de poder ao redor.${familyNote}`,
    };
  }
  return {
    tone: 'triste',
    story: `Em ${sector.name}, ${char.name} (#${char.slotNumber}) faleceu aos ${char.age} anos vitima de ${cause.toLowerCase()}.${familyNote} A noticia correu rapidamente pelos acampamentos vizinhos.`,
  };
}

export function buildDiscoveryStory(
  inventor: Character,
  tech: TechnologyDiscovery,
  sector: Sector,
  sharedWithTribe: boolean
): { story: string; tone: StoryTone } {
  const sharePhrase = sharedWithTribe
    ? `Movido pela cooperacao, compartilhou imediatamente o avanco com seu grupo.`
    : `Prudente e ambicioso, guardou os detalhes da tecnica inicialmente para seu circulo proximo.`;

  return {
    tone: 'empolgante',
    story: `Um marco historico em ${sector.name}! Apos dias de pratica como ${inventor.originRole.toLowerCase()}, ${inventor.name} dominou "${tech.name}" no Ano ${tech.discoveredYear}. ${tech.effectSummary} ${sharePhrase}`,
  };
}

export function buildConflictStory(
  attacker: Character,
  defender: Character,
  sector: Sector,
  attackerWon: boolean,
  isFirstTime: boolean
): { story: string; tone: StoryTone } {
  if (isFirstTime) {
    return {
      tone: 'tenso',
      story: `Pela primeira vez desde o naufragio, o sangue ferveu em ${sector.name}. ${attacker.name} avancou contra ${defender.name} e quebrou a paz fragil dos sobreviventes — um sinal claro de que a convivencia sem regras comeca a ruir.`,
    };
  }
  return {
    tone: 'tenso',
    story: attackerWon
      ? `Movido por rancor antigo e agressividade, ${attacker.name} confrontou ${defender.name} em ${sector.name} e levou a melhor na disputa, tomando parte de seus suprimentos.`
      : `Tentando impor sua vontade a forca em ${sector.name}, ${attacker.name} atacou ${defender.name}, mas acabou rechaçado e ferido no embate.`,
  };
}

export function buildTheftStory(
  thief: Character,
  victim: Character,
  sector: Sector,
  theftAllowed: boolean,
  isFirst: boolean
): { story: string; tone: StoryTone } {
  if (isFirst) {
    return {
      tone: 'tenso',
      story: `Na penumbra de ${sector.name}, ${thief.name} tomou alimentos guardados por ${victim.name}. Foi o primeiro furto registrado na historia da ilha — plantando a semente da desconfianca entre todos.`,
    };
  }
  return {
    tone: 'tenso',
    story: theftAllowed
      ? `Sem nenhuma lei que proibisse a pratica, ${thief.name} subtraiu suprimentos de ${victim.name} abertamente em ${sector.name}.`
      : `A pressao da fome falou mais alto que o medo em ${sector.name}: ${thief.name} furtou reservas de ${victim.name}.`,
  };
}

export function buildDepletionStory(sector: Sector, resourceName: string, year: number): { story: string; tone: StoryTone } {
  return {
    tone: 'dramatico',
    story: `Alerta de escassez no Ano ${year}: as reservas finitas de ${resourceName} em ${sector.name} chegaram ao fim. Quem dependia dessa fonte facil agora tera que migrar, negociar ou inovar para nao entrar em colapso.`,
  };
}
