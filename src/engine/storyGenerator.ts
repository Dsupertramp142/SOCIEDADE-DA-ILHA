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
  isFirstTime: boolean,
  conflictCount: number,
  originReason: string,
  context: {
    hasAntiViolenceLaw: boolean;
    differentTribes: boolean;
    loserFledTo?: string | null;
  }
): { story: string; tone: StoryTone } {
  const fleeNote = context.loserFledTo
    ? ` Apos o embate, o derrotado decidiu migrar para ${context.loserFledTo} para evitar novos choques.`
    : '';
  const lawNote = context.hasAntiViolenceLaw
    ? ' O confronto desafiou diretamente o pacto de nao-agressao da ilha.'
    : '';
  const tribeNote = context.differentTribes
    ? ' Como pertencem a tribos distintas, o atrito eleva a rivalidade entre os grupos.'
    : '';

  if (isFirstTime) {
    return {
      tone: 'tenso',
      story: `Pela primeira vez desde o naufragio, a convivencia ruiu em ${sector.name}. ${attacker.name} partiu para cima de ${defender.name} motivado por ${originReason.toLowerCase()}, inaugurando os conflitos fisicos na ilha.${fleeNote}`,
    };
  }

  if (conflictCount >= 3) {
    return {
      tone: 'dramatico',
      story: attackerWon
        ? `Novo capitulo da rivalidade antiga (${conflictCount}º embate): carregando a ferida de ${originReason.toLowerCase()}, ${attacker.name} voltou a enfrentar ${defender.name} em ${sector.name} e levou a melhor.${tribeNote}${fleeNote}`
        : `No ${conflictCount}º choque entre os rivais em ${sector.name}, ${attacker.name} tentou acertar contas por ${originReason.toLowerCase()}, mas ${defender.name} resistiu e conteve a investida.${tribeNote}${fleeNote}`,
    };
  }

  if (conflictCount === 2) {
    return {
      tone: 'tenso',
      story: attackerWon
        ? `Em revanche ligada a ${originReason.toLowerCase()}, ${attacker.name} surpreendeu ${defender.name} em ${sector.name} e tomou suprimentos na disputa.${lawNote}${fleeNote}`
        : `Tentando dar o troco por ${originReason.toLowerCase()}, ${attacker.name} investiu contra ${defender.name} em ${sector.name}, mas acabou rechaçado.${lawNote}${fleeNote}`,
    };
  }

  return {
    tone: 'tenso',
    story: attackerWon
      ? `A tensao explodiu em ${sector.name}: por conta de ${originReason.toLowerCase()}, ${attacker.name} confrontou ${defender.name} e saiu vencedor.${lawNote}${tribeNote}${fleeNote}`
      : `Pressionado por ${originReason.toLowerCase()}, ${attacker.name} atacou ${defender.name} em ${sector.name}, mas a reacao firme conteve a agressao.${lawNote}${tribeNote}${fleeNote}`,
  };
}

export function buildSectorTurmoilStory(
  sector: Sector,
  participantCount: number,
  causeSummary: string,
  day: number,
  month: number,
  year: number
): { story: string; tone: StoryTone } {
  return {
    tone: 'dramatico',
    story: `Dia tenso em ${sector.name} (D${day}/M${month}/Ano ${year}): ${causeSummary} provocaram uma onda de ${participantCount} envolvidos em brigas sucessivas pelo setor, deixando feridos e acendendo o alerta entre as liderancas.`,
  };
}

export function buildTheftStory(
  thief: Character,
  victim: Character,
  sector: Sector,
  theftAllowed: boolean,
  isFirst: boolean,
  sectorScarce: boolean,
  stolenItem: 'comida' | 'agua' = 'comida'
): { story: string; tone: StoryTone } {
  const itemLabel = stolenItem === 'agua' ? 'cantis de agua' : 'alimentos';
  if (isFirst) {
    return {
      tone: 'tenso',
      story: `Na penumbra de ${sector.name}, ${thief.name} subtraiu ${itemLabel} guardados por ${victim.name}. Foi o primeiro furto registrado na ilha — plantando a desconfianca entre os acampamentos.`,
    };
  }
  if (theftAllowed) {
    return {
      tone: 'tenso',
      story: `Sem leis punindo o furto, ${thief.name} tomou reservas de ${stolenItem === 'agua' ? 'agua' : 'comida'} de ${victim.name} em ${sector.name} sem disfarce, alimentando ressentimento silencioso.`,
    };
  }
  if (stolenItem === 'agua') {
    return {
      tone: 'tenso',
      story: `Castigado pela sede em ${sector.name}, ${thief.name} invadiu o estoque de ${victim.name} para roubar agua potavel, acendendo uma rivalidade imediata.`,
    };
  }
  if (sectorScarce) {
    return {
      tone: 'tenso',
      story: `Com a comida silvestre escassa em ${sector.name}, ${thief.name} cedeu ao desespero e furtou suprimentos de ${victim.name}, deixando uma rixa marcada.`,
    };
  }
  return {
    tone: 'tenso',
    story: `A fome falou mais alto que o risco de punicao em ${sector.name}: ${thief.name} invadiu o estoque de ${victim.name} e criou um novo foco de rivalidade.`,
  };
}

export function buildDepletionStory(
  sector: Sector,
  resourceName: string,
  year: number
): { story: string; tone: StoryTone } {
  return {
    tone: 'dramatico',
    story: `Alerta de escassez no Ano ${year}: as reservas finitas de ${resourceName} em ${sector.name} chegaram ao fim. Quem dependia dessa fonte facil agora tera que migrar, negociar ou inovar para nao entrar em colapso.`,
  };
}

export function buildAssassinationStory(
  killer: Character,
  victim: Character,
  sector: Sector,
  method: 'emboscada' | 'veneno' | 'execucao',
  reason: string,
  discovered: boolean
): { story: string; tone: StoryTone } {
  if (method === 'execucao') {
    return {
      tone: 'dramatico',
      story: `Por ordem direta em ${sector.name}, ${killer.name} executou ${victim.name} diante do grupo (${reason.toLowerCase()}). O ato brutal consolidou o temor em torno da lideranca.`,
    };
  }
  if (method === 'veneno') {
    return {
      tone: 'triste',
      story: discovered
        ? `Escandalo sombrio em ${sector.name}: ${victim.name} morreu envenenado apos ${killer.name} adulterar suas racoes por ${reason.toLowerCase()}. Testemunhas ligaram o crime ao culpado.`
        : `Tragedia silenciosa em ${sector.name}: ${victim.name} caiu sem vida apos ingerir suprimentos envenenados na calada da noite. O culpado (${killer.name}) ocultou os rastros, embora suspeitas rondem a comunidade.`,
    };
  }
  return {
    tone: 'dramatico',
    story: discovered
      ? `Sangue e choque em ${sector.name}! Movido por ${reason.toLowerCase()}, ${killer.name} armou uma emboscada mortal contra ${victim.name} e nao deixou chances de defesa.`
      : `Na penumbra de ${sector.name}, ${victim.name} foi encontrado morto apos uma emboscada brutal ligada a ${reason.toLowerCase()}. ${killer.name} agiu sem deixar testemunhas claras.`,
  };
}

export function buildLawEnactedStory(
  proposer: Character,
  lawTitle: string,
  category: string,
  sector: Sector,
  reasonNote: string,
  targetName?: string
): { story: string; tone: StoryTone } {
  if (category === 'tirania') {
    return {
      tone: 'dramatico',
      story: `Concentrando poder em ${sector.name}, ${proposer.name} impôs o decreto "${lawTitle}" para consolidar privilegios e controle sobre o grupo. A decisao provoca obediencia imediata nos aliados e ressentimento silencioso entre os oprimidos.`,
    };
  }
  if (category === 'rancor') {
    return {
      tone: 'tenso',
      story: `${proposer.name} transformou rixa em lei em ${sector.name}: nasceu "${lawTitle}"${targetName ? ` mirando diretamente ${targetName}` : ''}. ${reasonNote}.`,
    };
  }
  if (category === 'capricho') {
    return {
      tone: 'dramatico',
      story: `Num decreto autoritario e imprevisivel em ${sector.name}, ${proposer.name} baixou "${lawTitle}". As exigencias do poder comecam a dobrar a rotina dos moradores.`,
    };
  }
  return {
    tone: 'empolgante',
    story: `Em reuniao em ${sector.name}, ${proposer.name} articulou e aprovou "${lawTitle}" para organizar a convivencia diante dos desafios da ilha.`,
  };
}

export function buildClanWarStory(
  tribeAName: string,
  tribeBName: string,
  sector: Sector,
  cause: string,
  isDeclaration: boolean
): { story: string; tone: StoryTone } {
  if (isDeclaration) {
    return {
      tone: 'dramatico',
      story: `Tambores de ruptura na ilha! Apos ${cause.toLowerCase()}, ${tribeAName} e ${tribeBName} romperam qualquer tregua e entraram em guerra aberta com foco em ${sector.name}.`,
    };
  }
  return {
    tone: 'tenso',
    story: `Guerreiros de ${tribeAName} e ${tribeBName} chocaram-se em ${sector.name} em mais um episodio da guerra pelo territorio (${cause.toLowerCase()}).`,
  };
}

