import { ACTION_LABELS } from './presets';
import type {
  ChronicleEvent,
  SectorId,
  SimulationState,
  StoryArc,
  StoryChapter,
  StoryMilestone,
} from '../types/simulation';

export function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function getEraLabel(state: SimulationState): string {
  const ids = new Set(state.discoveries.map((d) => d.id));
  if (ids.has('metalurgia')) return 'Era da Forja e Metal';
  if (ids.has('agricultura') || ids.has('armazem_poco')) return 'Era Agricola e Urbana';
  if (state.tribes.length >= 2 || state.laws.length >= 1) return 'Era das Tribos e Leis';
  if (ids.has('fogueira') || ids.has('ferramentas_pedra')) return 'Era do Fogo e Pedra';
  return 'Era do Naufragio';
}

function getFinitePercent(state: SimulationState): number {
  let cur = 0;
  let init = 0;
  for (const s of Object.values(state.sectors)) {
    cur += s.wildFoodFinite + s.looseWoodFinite + s.stoneFinite + s.oreFinite + s.rareHerbsFinite;
    init += s.wildFoodInitial + s.looseWoodInitial + s.stoneInitial + s.oreInitial + s.rareHerbsInitial;
  }
  return init > 0 ? Math.round((cur / init) * 100) : 0;
}

function buildAvatarExcerpt(state: SimulationState): string | null {
  if (!state.playerAvatarId) return null;
  const av = state.characters.find((c) => c.id === state.playerAvatarId);
  if (!av) return null;

  const sectorName = state.sectors[av.sectorId]?.name ?? av.sectorId;
  const tribe = av.tribeId ? state.tribes.find((t) => t.id === av.tribeId) : null;
  const familyParts: string[] = [];
  if (av.spouseId) {
    const sp = state.characters.find((c) => c.id === av.spouseId);
    if (sp) familyParts.push(`unido(a) a ${sp.name}`);
  }
  if (av.childrenIds.length > 0) {
    familyParts.push(`com ${av.childrenIds.length} filho(s)`);
  }
  const familyText = familyParts.length > 0 ? `, ${familyParts.join(' e ')}` : '';

  if (av.status === 'morto') {
    return `${av.name} (#101) encerrou sua jornada aos ${av.age} anos em ${sectorName} (${av.causeOfDeath ?? 'causas naturais'})${familyText}.`;
  }
  if (av.status === 'exilado') {
    return `${av.name} (#101) foi exilado da comunidade (${av.causeOfDeath ?? 'regra da ilha'}).`;
  }

  const latestMem = av.memories[0]?.summary;
  const actionNow = ACTION_LABELS[av.lastAction]?.toLowerCase() ?? 'sobrevivendo';
  return `${av.name} (#101, ${av.originRole.toLowerCase()}) permanece vivo em ${sectorName}${tribe ? ` pelo grupo ${tribe.name}` : ''}${familyText}, dedicado a ${actionNow} (saude ${Math.round(av.needs.health)}/100)${latestMem ? `. Memoria recente: ${latestMem}` : '.'}`;
}

export function composeChapterProse(
  state: SimulationState,
  chapter: StoryChapter,
  chapterEvents: ChronicleEvent[]
): { paragraphs: string[]; avatarExcerpt: string | null } {
  const alive = state.characters.filter((c) => c.status === 'vivo');
  const finitePct = getFinitePercent(state);

  const sectorCounts: Record<SectorId, number> = {
    praia: 0,
    fonte: 0,
    floresta: 0,
    recifes: 0,
    vale: 0,
  };
  for (const c of alive) sectorCounts[c.sectorId] += 1;
  const topSectorEntry = (Object.entries(sectorCounts) as Array<[SectorId, number]>).sort(
    (a, b) => b[1] - a[1]
  )[0];
  const topSectorName = state.sectors[topSectorEntry[0]].name;

  const p1 =
    chapter.number === 1
      ? `Entre o Dia ${chapter.startDay} do Mes ${chapter.startMonth} e o Dia ${chapter.endDay}/${chapter.endMonth} (Ano ${chapter.endYear}), ${alive.length} sobreviventes buscavam se firmar na ilha. A maior parte se concentrava em ${topSectorName} (${topSectorEntry[1]} pessoas), enquanto as reservas naturais somavam ${finitePct}% do total original.`
      : `Durante o Capitulo ${toRoman(chapter.number)} (D${chapter.startDay}/M${chapter.startMonth}/A${chapter.startYear} a D${chapter.endDay}/M${chapter.endMonth}/A${chapter.endYear}), a ilha contava com ${alive.length} habitantes vivos sob o clima cultural "${state.culture.identityTitle}". ${topSectorName} reunia o maior nucleo (${topSectorEntry[1]} moradores) e as reservas finitas restavam em ${finitePct}%.`;

  const techs = chapterEvents.filter((e) => e.category === 'tecnologia');
  const politics = chapterEvents.filter((e) => e.category === 'politica');
  const families = chapterEvents.filter((e) => e.category === 'familia');

  const progressParts: string[] = [];
  if (techs.length > 0) {
    progressParts.push(
      `No campo tecnico, ${techs.map((t) => t.title.replace('Descoberta: ', '')).join(', ')} transformou o modo de sobrevivencia`
    );
  }
  if (politics.length > 0) {
    progressParts.push(
      `Na organizacao politica, destacou-se ${politics[0].title.toLowerCase()}`
    );
  }
  if (families.length > 0) {
    progressParts.push(
      `Novas geracoes e unioes familiares ganharam espaco (${families.length} marco(s) afetivo(s))`
    );
  }
  if (progressParts.length === 0) {
    progressParts.push(
      state.tribes.length > 0
        ? `As ${state.tribes.length} tribos existentes consolidaram suas rotinas de coleta, pesca e construcao de abrigos`
        : 'Sem tribos formadas ou grandes leis ainda, os naufragos dependiam de iniciativas individuais e pequenos grupos de confianca'
    );
  }
  const p2 = `${progressParts.join('. ')}.`;

  const conflicts = chapterEvents.filter((e) => e.category === 'conflito');
  const deaths = chapterEvents.filter(
    (e) => e.title.includes('morreu') || e.title.includes('faleceu') || e.title.includes('exilado')
  );
  const depletions = chapterEvents.filter((e) => e.category === 'economia');
  const rulesEvts = chapterEvents.filter((e) => e.isUserIntervention);

  const tensionParts: string[] = [];
  if (rulesEvts.length > 0) {
    tensionParts.push(rulesEvts[0].narrativeStory || rulesEvts[0].title);
  }
  if (depletions.length > 0) {
    tensionParts.push(
      `A escassez apertou com ${depletions[0].title.toLowerCase()}, forcando mudancas de setor`
    );
  }
  if (conflicts.length > 0) {
    tensionParts.push(
      `${conflicts.length} episodio(s) de atrito marcaram o periodo, tendo como destaque "${conflicts[0].title}"`
    );
  }
  if (deaths.length > 0) {
    tensionParts.push(
      `A comunidade tambem enfrentou ${deaths.length} perda(s), incluindo ${deaths[0].title}`
    );
  }

  const p3 =
    tensionParts.length > 0
      ? `${tensionParts.join('. ')}.`
      : 'O periodo transcorreu sem rupturas violentas ou perdas graves, permitindo que a rotina estabilizasse.';

  return {
    paragraphs: [p1, p2, p3],
    avatarExcerpt: buildAvatarExcerpt(state),
  };
}

export function createInitialChronicle(
  charactersCount: number,
  state?: SimulationState
): { chapters: StoryChapter[]; milestones: StoryMilestone[] } {
  const ch1: StoryChapter = {
    id: 'chap_1',
    number: 1,
    title: 'O Naufragio e os Primeiros Passos',
    eraLabel: 'Era do Naufragio',
    startDay: 1,
    startMonth: 1,
    startYear: 1,
    endDay: 1,
    endMonth: 1,
    endYear: 1,
    isOpen: true,
    turningPoint: `Desembarque de ${charactersCount} sobreviventes sem leis nem ferramentas.`,
    paragraphs: [
      `No Dia 1 do Mes 1 (Ano 1), ${charactersCount} sobreviventes chegaram a Praia do Desembarque trazendo apenas suas habilidades de origem, tracos proprios e poucas reservas de alimento.`,
      'Sem chefes, leis ou tecnologia, cada habitante comecou a decidir por conta propria entre buscar agua na Nascente, coletar na mata ou tentar erguer o primeiro abrigo.',
    ],
    avatarExcerpt: state ? buildAvatarExcerpt(state) : null,
    keyCharacterIds: [],
    keyEventIds: ['evt_arrival'],
  };

  const m1: StoryMilestone = {
    id: 'ms_arrival',
    label: 'Naufragio',
    chapterNumber: 1,
    day: 1,
    month: 1,
    year: 1,
    category: 'sobrevivencia',
  };

  return { chapters: [ch1], milestones: [m1] };
}

function chooseNextChapterTitle(trigger: ChronicleEvent, nextNum: number): { title: string; turningPoint: string } {
  if (trigger.category === 'tecnologia') {
    const techName = trigger.title.replace('Descoberta: ', '');
    return {
      title: `A Revolucao de ${techName}`,
      turningPoint: trigger.description || trigger.title,
    };
  }
  if (trigger.category === 'politica') {
    return {
      title: trigger.title.includes('tribo')
        ? 'O Nascimento das Tribos'
        : trigger.title.includes('Queda da tirania')
        ? 'A Queda da Tirania'
        : trigger.title.includes('Cisao')
        ? 'Ruptura e Novos Clas'
        : trigger.title.includes('Tratado de paz')
        ? 'Pacto de Paz entre Clas'
        : trigger.title.includes('lei') || trigger.title.includes('decreto')
        ? 'Novas Leis e Poder na Ilha'
        : 'Disputa pelo Poder',
      turningPoint: trigger.description || trigger.title,
    };
  }
  if (trigger.category === 'economia') {
    return {
      title: 'A Pressao da Escassez',
      turningPoint: trigger.description || trigger.title,
    };
  }
  if (trigger.category === 'catastrofe' || trigger.isUserIntervention) {
    return {
      title: trigger.title.replace('Nova condicao aplicada: ', ''),
      turningPoint: trigger.description || trigger.title,
    };
  }
  if (trigger.category === 'conflito') {
    return {
      title: trigger.title.includes('Guerra entre clas')
        ? 'Guerra Aberta entre Clas'
        : trigger.title.includes('Assassinato') || trigger.title.includes('Execucao')
        ? 'Sangue na Sombra'
        : 'Tempos de Rixas e Tumultos',
      turningPoint: trigger.description || trigger.title,
    };
  }
  return {
    title: `Capitulo ${toRoman(nextNum)}: Novos Rumos da Ilha`,
    turningPoint: trigger.title,
  };
}

export function ensureChronicleInitialized(state: SimulationState): SimulationState {
  if (Array.isArray(state.chapters) && state.chapters.length > 0 && Array.isArray(state.milestones)) {
    return state;
  }
  const init = createInitialChronicle(state.characters.length, state);
  return {
    ...state,
    chapters: init.chapters,
    milestones: init.milestones,
  };
}

export function updateChronicleForDay(state: SimulationState, dayEvents: ChronicleEvent[]) {
  if (!Array.isArray(state.chapters) || state.chapters.length === 0) {
    const init = createInitialChronicle(state.characters.length, state);
    state.chapters = init.chapters;
    state.milestones = init.milestones;
  }

  let current = state.chapters[state.chapters.length - 1];
  current.endDay = state.day;
  current.endMonth = state.month;
  current.endYear = state.year;

  for (const evt of dayEvents) {
    if (!current.keyEventIds.includes(evt.id) && current.keyEventIds.length < 36) {
      current.keyEventIds.push(evt.id);
    }
    for (const cid of evt.involvedIds) {
      if (!current.keyCharacterIds.includes(cid) && current.keyCharacterIds.length < 10) {
        current.keyCharacterIds.push(cid);
      }
    }
  }

  // Registrar marcos na linha do tempo visual
  const recordMilestone = (id: string, label: string, evt: ChronicleEvent) => {
    if (state.milestones.some((m) => m.id === id)) return;
    state.milestones.push({
      id,
      label,
      chapterNumber: current.number,
      day: evt.day,
      month: evt.month,
      year: evt.year,
      category: evt.category,
    });
  };

  for (const evt of dayEvents) {
    if (evt.milestoneKey === 'first_shelter') recordMilestone('ms_shelter', '1º Abrigo', evt);
    else if (evt.milestoneKey === 'first_tribe') recordMilestone('ms_tribe', '1ª Tribo', evt);
    else if (evt.milestoneKey === 'first_conflict') recordMilestone('ms_conflict', '1º Conflito', evt);
    else if (evt.milestoneKey === 'first_birth') recordMilestone('ms_birth', '1º Nascimento', evt);
    else if (evt.milestoneKey === 'first_law') recordMilestone('ms_law', '1ª Lei', evt);
    else if (evt.milestoneKey === 'first_assassination') recordMilestone('ms_murder', '1º Assassinato', evt);
    else if (evt.milestoneKey === 'first_clan_war') recordMilestone('ms_war', '1ª Guerra Tribal', evt);
    else if (evt.category === 'tecnologia') {
      const short = evt.title.replace('Descoberta: ', '').split(' ').slice(0, 2).join(' ');
      recordMilestone(`ms_tech_${evt.id}`, short, evt);
    } else if (evt.category === 'politica' && evt.title.includes('Queda da tirania')) {
      recordMilestone('ms_first_coup', 'Queda Tirania', evt);
    } else if (evt.isUserIntervention && evt.category === 'catastrofe') {
      recordMilestone(`ms_cat_${evt.id}`, evt.title.slice(0, 18), evt);
    }
  }

  // Coletar eventos ligados ao capitulo atual para gerar prosa viva
  const allKnownEvents = [...dayEvents, ...state.events];
  const eventMap = new Map<string, ChronicleEvent>();
  for (const e of allKnownEvents) eventMap.set(e.id, e);
  const currentChapterEvents = current.keyEventIds
    .map((id) => eventMap.get(id))
    .filter((e): e is ChronicleEvent => Boolean(e));

  const composed = composeChapterProse(state, current, currentChapterEvents);
  current.paragraphs = composed.paragraphs;
  current.avatarExcerpt = composed.avatarExcerpt;
  current.eraLabel = getEraLabel(state);

  // Verificar ponto de virada para abrir proximo capitulo
  const chapterAgeDays =
    (state.year - current.startYear) * 360 +
    (state.month - current.startMonth) * 30 +
    (state.day - current.startDay);

  const minDays = current.number === 1 ? 8 : 22;
  if (chapterAgeDays >= minDays && state.chapters.length < 40) {
    const turningEvt =
      dayEvents.find((e) => e.category === 'tecnologia') ??
      dayEvents.find((e) => e.title.includes('Guerra entre clas')) ??
      dayEvents.find((e) => e.title.includes('Assassinato') || e.title.includes('Queda da tirania')) ??
      dayEvents.find((e) => e.milestoneKey === 'first_tribe' || (e.category === 'politica' && (e.title.includes('lei') || e.title.includes('Cisao') || e.title.includes('Novo decreto')))) ??
      dayEvents.find((e) => e.isUserIntervention) ??
      dayEvents.find((e) => e.category === 'economia') ??
      dayEvents.find((e) => e.title.startsWith('Tumulto em')) ??
      (chapterAgeDays >= 180 ? dayEvents.find((e) => e.importance === 'alta') : undefined);

    if (turningEvt) {
      current.isOpen = false;
      const nextNum = current.number + 1;
      const { title, turningPoint } = chooseNextChapterTitle(turningEvt, nextNum);
      const nextChapter: StoryChapter = {
        id: `chap_${nextNum}`,
        number: nextNum,
        title,
        eraLabel: getEraLabel(state),
        startDay: state.day,
        startMonth: state.month,
        startYear: state.year,
        endDay: state.day,
        endMonth: state.month,
        endYear: state.year,
        isOpen: true,
        turningPoint,
        paragraphs: [],
        avatarExcerpt: buildAvatarExcerpt(state),
        keyCharacterIds: [...turningEvt.involvedIds],
        keyEventIds: [turningEvt.id],
      };
      const nextComposed = composeChapterProse(state, nextChapter, [turningEvt]);
      nextChapter.paragraphs = nextComposed.paragraphs;
      state.chapters.push(nextChapter);
    }
  }
}

export function extractStoryArcs(state: SimulationState): StoryArc[] {
  const arcs: StoryArc[] = [];

  // 1. Arcos de Rivalidade (conectando faisca -> embates -> desfecho atual)
  const seenPairs = new Set<string>();
  const rivalryCandidates: Array<{
    a: (typeof state.characters)[number];
    b: (typeof state.characters)[number];
    count: number;
    grudge: number;
    origin: string;
  }> = [];

  for (const c of state.characters) {
    for (const rel of Object.values(c.relationships)) {
      const count = rel.conflictCount ?? 0;
      if (count === 0 && rel.grudge < 34) continue;
      const other = state.characters.find((x) => x.id === rel.targetId);
      if (!other) continue;
      const key = [c.id, other.id].sort().join('__');
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);

      const reverse = other.relationships[c.id];
      const maxCount = Math.max(count, reverse?.conflictCount ?? 0);
      const maxGrudge = Math.max(rel.grudge, reverse?.grudge ?? 0);
      const origin =
        rel.grudgeOrigin ||
        reverse?.grudgeOrigin ||
        `atrito por recursos em ${state.sectors[c.sectorId]?.name ?? 'ilha'}`;

      rivalryCandidates.push({
        a: c,
        b: other,
        count: maxCount,
        grudge: maxGrudge,
        origin,
      });
    }
  }

  rivalryCandidates
    .sort((x, y) => y.count * 25 + y.grudge - (x.count * 25 + x.grudge))
    .slice(0, 6)
    .forEach((item, idx) => {
      const sameSector = item.a.sectorId === item.b.sectorId;
      const statusLabel =
        item.a.status !== 'vivo' || item.b.status !== 'vivo'
          ? 'Encerrada por perda'
          : !sameSector
          ? 'Separados em setores diferentes'
          : item.grudge >= 40
          ? 'Rivalidade ativa'
          : 'Em esfriamento / tregua';

      const steps: Array<{ when: string; text: string }> = [
        {
          when: 'Origem',
          text: `Faisca inicial: ${item.origin}.`,
        },
        {
          when: `${item.count} embate(s)`,
          text: `${item.a.name} e ${item.b.name} acumularam ${item.count} confronto(s) direto(s).`,
        },
        {
          when: 'Situacao atual',
          text:
            item.a.status !== 'vivo'
              ? `${item.a.name} deixou a ilha (${item.a.causeOfDeath ?? item.a.status}).`
              : item.b.status !== 'vivo'
              ? `${item.b.name} deixou a ilha (${item.b.causeOfDeath ?? item.b.status}).`
              : sameSector
              ? `Ambos permanecem em ${state.sectors[item.a.sectorId]?.name} com rancor maximo em ${Math.round(item.grudge)}.`
              : `${item.a.name} esta em ${state.sectors[item.a.sectorId]?.name} e ${item.b.name} em ${state.sectors[item.b.sectorId]?.name}.`,
        },
      ];

      arcs.push({
        id: `arc_riv_${idx}`,
        kind: 'rivalidade',
        title: `Rixa: ${item.a.name} x ${item.b.name}`,
        statusLabel,
        steps,
        involvedIds: [item.a.id, item.b.id],
      });
    });

  // 2. Arcos de Poder, Tribos & Guerras entre Clas
  for (const tribe of state.tribes) {
    const leader = state.characters.find((c) => c.id === tribe.leaderId);
    const diploSteps: Array<{ when: string; text: string }> = [
      {
        when: `Ano ${tribe.foundedYear}`,
        text: `Grupo fundado em ${state.sectors[tribe.homeSectorId]?.name ?? tribe.homeSectorId} sob modelo ${tribe.governance}.`,
      },
      {
        when: 'Lideranca atual',
        text: leader
          ? `${leader.name} (${leader.originRole}) conduz ${tribe.memberIds.length} aliados.`
          : 'Grupo operando sem lider definido no momento.',
      },
    ];
    for (const [otherId, rel] of Object.entries(tribe.relations ?? {})) {
      if (rel.status === 'neutro') continue;
      const other = state.tribes.find((x) => x.id === otherId);
      if (!other) continue;
      diploSteps.push({
        when: rel.status === 'guerra' ? 'Em guerra' : rel.status === 'alianca' ? 'Alianca' : 'Tensao',
        text: `${rel.status === 'guerra' ? 'Guerra aberta' : rel.status === 'alianca' ? 'Alianca firme' : 'Tensao fronteirica'} com ${other.name}${rel.origin ? ` (${rel.origin})` : ''}.`,
      });
    }
    arcs.push({
      id: `arc_tribe_${tribe.id}`,
      kind: 'poder',
      title: `Trajetoria de ${tribe.name}`,
      statusLabel: tribe.governance === 'tirania' ? `Tirania · ${tribe.memberIds.length} membros` : `${tribe.memberIds.length} membros`,
      steps: diploSteps,
      involvedIds: leader ? [leader.id] : [],
    });
  }

  // 3. Arco Tecnologico e Sobrevivencia
  if (state.discoveries.length > 0) {
    arcs.push({
      id: 'arc_tech',
      kind: 'sobrevivencia',
      title: `Evolucao Tecnica da Ilha (${state.discoveries.length}/8)`,
      statusLabel: getEraLabel(state),
      steps: state.discoveries.map((d) => ({
        when: `D${d.discoveredDay}/M${d.discoveredMonth}/A${d.discoveredYear}`,
        text: `${d.discoveredByName} (${d.discoveredByRole.toLowerCase()}) dominou "${d.name}".`,
      })),
      involvedIds: state.discoveries.map((d) => d.discoveredById).slice(0, 6),
    });
  }

  // 4. Saga Pessoal do Avatar #101
  if (state.playerAvatarId) {
    const av = state.characters.find((c) => c.id === state.playerAvatarId);
    if (av) {
      const steps: Array<{ when: string; text: string }> = av.memories
        .slice(0, 6)
        .reverse()
        .map((m) => ({
          when: `D${m.day}/M${m.month}/A${m.year}`,
          text: m.summary,
        }));
      if (av.childrenIds.length > 0) {
        steps.push({
          when: 'Descendencia',
          text: `${av.childrenIds.length} filho(s) na ilha levando a linhagem adiante.`,
        });
      }
      arcs.push({
        id: 'arc_avatar_101',
        kind: 'linhagem',
        title: `Saga de ${av.name} (#101)`,
        statusLabel: av.status === 'vivo' ? 'Em curso' : av.status,
        steps,
        involvedIds: [av.id, ...av.childrenIds.slice(0, 4)],
      });
    }
  }

  return arcs;
}
