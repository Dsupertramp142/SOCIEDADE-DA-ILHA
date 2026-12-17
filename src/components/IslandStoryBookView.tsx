import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Loader2,
  Sparkles,
  User,
} from 'lucide-react';
import { extractStoryArcs, toRoman } from '../engine/chronicleBuilder';
import type { SimulationState, StoryArc, StoryChapter } from '../types/simulation';

type IslandStoryBookViewProps = {
  sim: SimulationState;
  onSelectCharacter: (charId: string) => void;
  onSaveChapterAI: (chapterId: string, aiText: string) => void;
};

type StorySubView = 'capitulos' | 'tramas';
type ArcFilter = 'todos' | StoryArc['kind'];

export const IslandStoryBookView: React.FC<IslandStoryBookViewProps> = ({
  sim,
  onSelectCharacter,
  onSaveChapterAI,
}) => {
  const [subView, setSubView] = useState<StorySubView>('capitulos');
  const [chronological, setChronological] = useState(true);
  const [avatarOnly, setAvatarOnly] = useState(false);
  const [arcFilter, setArcFilter] = useState<ArcFilter>('todos');
  const [expandedChapterEvents, setExpandedChapterEvents] = useState<Record<string, boolean>>({});
  const [loadingChapterId, setLoadingChapterId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [highlightedChapterNum, setHighlightedChapterNum] = useState<number | null>(null);

  const aliveCount = sim.characters.filter((c) => c.status === 'vivo').length;
  const deadCount = sim.characters.filter((c) => c.status === 'morto').length;
  const exiledCount = sim.characters.filter((c) => c.status === 'exilado').length;

  const eventLookup = useMemo(() => {
    const map = new Map<string, (typeof sim.events)[number]>();
    for (const e of sim.events) map.set(e.id, e);
    for (const snap of sim.yearlySnapshots) {
      for (const e of snap.events) {
        if (!map.has(e.id)) map.set(e.id, e);
      }
    }
    return map;
  }, [sim.events, sim.yearlySnapshots]);

  const arcs = useMemo(() => extractStoryArcs(sim), [sim]);
  const filteredArcs =
    arcFilter === 'todos' ? arcs : arcs.filter((a) => a.kind === arcFilter);

  const chapters = useMemo(() => {
    const list = sim.chapters ?? [];
    const filtered =
      avatarOnly && sim.playerAvatarId
        ? list.filter((ch) => ch.avatarExcerpt || ch.keyCharacterIds.includes(sim.playerAvatarId!))
        : list;
    return chronological ? filtered : [...filtered].reverse();
  }, [sim.chapters, chronological, avatarOnly, sim.playerAvatarId]);

  const milestones = sim.milestones ?? [];

  function jumpToChapter(chapterNum: number) {
    setSubView('capitulos');
    setHighlightedChapterNum(chapterNum);
    window.setTimeout(() => {
      const el = document.getElementById(`story-chapter-${chapterNum}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  async function handleNarrateChapter(chapter: StoryChapter) {
    setLoadingChapterId(chapter.id);
    setAiError(null);
    try {
      const res = await fetch('/api/narrate-chapter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Capitulo ${toRoman(chapter.number)}: ${chapter.title}`,
          period: `D${chapter.startDay}/M${chapter.startMonth}/A${chapter.startYear} ate D${chapter.endDay}/M${chapter.endMonth}/A${chapter.endYear}`,
          turningPoint: chapter.turningPoint,
          facts: chapter.paragraphs.join('\n'),
          avatarExcerpt: chapter.avatarExcerpt ?? '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Nao foi possivel narrar este capitulo.');
        return;
      }
      onSaveChapterAI(chapter.id, data.prose);
    } catch {
      setAiError('Erro de conexao ao solicitar narracao literaria do capitulo.');
    } finally {
      setLoadingChapterId(null);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Cabecalho do Livro da Ilha */}
      <section className="bg-white border border-[#E2E5E9] rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#0F5E6B] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              Livro de Cronicas da Ilha
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14181F]">
              A Saga da Ilha — Ano {sim.year} (Dia {sim.day}/{sim.month})
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-3xl">
              Dos {sim.characters.length} habitantes registrados ate hoje,{' '}
              <strong className="text-[#14181F]">{aliveCount}</strong> seguem vivos (
              {deadCount} mortos, {exiledCount} exilados), sob a identidade cultural{' '}
              <strong className="text-[#14181F]">"{sim.culture.identityTitle}"</strong> e com{' '}
              <strong className="text-[#0F5E6B]">{sim.discoveries.length} descoberta(s)</strong>{' '}
              alcancadas em {sim.totalDaysElapsed} dias de historia.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center p-1 bg-[#EAECEF] rounded-lg">
              <button
                type="button"
                onClick={() => setSubView('capitulos')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  subView === 'capitulos' ? 'bg-white text-[#14181F] shadow-xs' : 'text-[#596270]'
                }`}
              >
                Capitulos ({sim.chapters?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setSubView('tramas')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  subView === 'tramas' ? 'bg-white text-[#14181F] shadow-xs' : 'text-[#596270]'
                }`}
              >
                Tramas Conectadas ({arcs.length})
              </button>
            </div>
          </div>
        </div>

        {/* Trilha Horizontal de Marcos */}
        {milestones.length > 0 && (
          <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
            <div className="text-[11px] font-semibold text-[#596270]">
              Linha do Tempo de Marcos (clique para ir ao capitulo)
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {milestones.map((ms, idx) => (
                <React.Fragment key={ms.id}>
                  <button
                    type="button"
                    onClick={() => jumpToChapter(ms.chapterNumber)}
                    className="shrink-0 text-left px-3 py-1.5 rounded-lg border border-[#E2E5E9] bg-[#FAFAFA] hover:border-[#0F5E6B] hover:bg-[#F0F7F8] transition-colors"
                  >
                    <div className="text-xs font-semibold text-[#14181F]">{ms.label}</div>
                    <div className="text-[10px] font-mono-tabular text-[#596270]">
                      Cap. {toRoman(ms.chapterNumber)} · D{ms.day}/M{ms.month}/A{ms.year}
                    </div>
                  </button>
                  {idx < milestones.length - 1 && (
                    <span className="text-[#CBD5E1] text-xs shrink-0">→</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </section>

      {aiError && (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {subView === 'capitulos' ? (
        <div className="space-y-5">
          {/* Controles de Leitura */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#596270]">
              Leitura em formato cronologico de livro — cada capitulo costura os acontecimentos do periodo.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sim.playerAvatarId && (
                <button
                  type="button"
                  onClick={() => setAvatarOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    avatarOnly
                      ? 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#D4D8DF] bg-white text-[#475569] hover:text-[#14181F]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  {avatarOnly ? 'Mostrando Saga #101' : 'Focar no #101'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setChronological((c) => !c)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors"
              >
                <ArrowDownUp className="w-3.5 h-3.5" />
                {chronological ? 'Ordem: Cap. I → Atual' : 'Ordem: Atual → Cap. I'}
              </button>
            </div>
          </div>

          {chapters.map((chapter) => {
            const protagonists = chapter.keyCharacterIds
              .map((id) => sim.characters.find((c) => c.id === id))
              .filter((c): c is NonNullable<typeof c> => Boolean(c));
            const chapterEvents = chapter.keyEventIds
              .map((id) => eventLookup.get(id))
              .filter((e): e is NonNullable<typeof e> => Boolean(e));
            const isExpanded = Boolean(expandedChapterEvents[chapter.id]);
            const isHighlighted = highlightedChapterNum === chapter.number;

            return (
              <article
                id={`story-chapter-${chapter.number}`}
                key={chapter.id}
                className={`bg-white border rounded-xl p-6 space-y-4 transition-colors ${
                  isHighlighted
                    ? 'border-[#0F5E6B] ring-2 ring-[#0F5E6B]/15'
                    : 'border-[#E2E5E9]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEEF2] pb-3.5">
                  <div>
                    <div className="text-xs font-mono-tabular font-semibold text-[#0F5E6B]">
                      CAPITULO {toRoman(chapter.number)} · D{chapter.startDay}/M{chapter.startMonth}/A{chapter.startYear}
                      {' — '}
                      D{chapter.endDay}/M{chapter.endMonth}/A{chapter.endYear} · {chapter.eraLabel}
                    </div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#14181F] mt-1">
                      {chapter.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {chapter.isOpen && (
                      <span className="text-[11px] font-semibold text-[#0F5E6B] bg-[#F0F7F8] px-2.5 py-1 rounded-md">
                        Em andamento
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleNarrateChapter(chapter)}
                      disabled={loadingChapterId === chapter.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4D8DF] bg-[#FAFAFA] text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] hover:text-[#0F5E6B] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {loadingChapterId === chapter.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#0F5E6B]" />
                      )}
                      {chapter.aiExpandedText ? 'Reescrever com IA' : 'Narrar Capitulo com IA'}
                    </button>
                  </div>
                </div>

                <div className="text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E5E9] rounded-lg px-3.5 py-2.5">
                  <span className="font-semibold text-[#14181F]">Virada do capitulo: </span>
                  {chapter.turningPoint}
                </div>

                {/* Prosa Continua do Capitulo */}
                {chapter.aiExpandedText ? (
                  <div className="space-y-3 text-sm text-[#1E293B] leading-relaxed">
                    {chapter.aiExpandedText.split('\n\n').map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                    <div className="text-[11px] text-[#0F5E6B] font-medium">
                      Narracao literaria gerada por IA a partir dos fatos reais deste capitulo
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-sm text-[#1E293B] leading-relaxed">
                    {chapter.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                )}

                {/* Trecho do Avatar #101 */}
                {chapter.avatarExcerpt && (
                  <div className="rounded-lg border border-[#F59E0B]/35 bg-[#FFFBEB] px-4 py-3 text-xs text-[#78350F] leading-relaxed">
                    <span className="font-semibold text-[#92400E]">Na pele do #101: </span>
                    {chapter.avatarExcerpt}
                  </div>
                )}

                {/* Protagonistas + Fatos Ligados */}
                <div className="pt-3 border-t border-[#ECEEF2] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {protagonists.length > 0 && (
                      <>
                        <span className="text-[#596270]">Protagonistas:</span>
                        {protagonists.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onSelectCharacter(p.id)}
                            className="text-[#0F5E6B] font-semibold hover:underline"
                          >
                            {p.name} (#{p.slotNumber})
                          </button>
                        ))}
                      </>
                    )}
                  </div>

                  {chapterEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChapterEvents((prev) => ({
                          ...prev,
                          [chapter.id]: !prev[chapter.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#14181F]"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      {isExpanded
                        ? 'Ocultar fatos ligados'
                        : `Ver fatos do capitulo (${chapterEvents.length})`}
                    </button>
                  )}
                </div>

                {isExpanded && chapterEvents.length > 0 && (
                  <div className="bg-[#FAFAFA] border border-[#ECEEF2] rounded-lg p-3.5 space-y-2">
                    {chapterEvents.map((ev) => (
                      <div key={ev.id} className="text-xs text-[#334155] flex gap-2">
                        <span className="font-mono-tabular text-[#0F5E6B] shrink-0">
                          D{ev.day}/M{ev.month}
                        </span>
                        <span>
                          <strong className="text-[#14181F]">{ev.title}</strong> — {ev.causalNote}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#596270] flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-[#0F5E6B]" />
              Acompanhe cada fio narrativo do comeco ate o desfecho atual.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['todos', 'Todas'],
                  ['rivalidade', 'Rivalidades'],
                  ['poder', 'Poder e Tribos'],
                  ['sobrevivencia', 'Inovacao'],
                  ['linhagem', 'Saga #101'],
                ] as Array<[ArcFilter, string]>
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setArcFilter(kind)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    arcFilter === kind
                      ? 'border-[#0F5E6B] bg-[#F0F7F8] text-[#0F5E6B]'
                      : 'border-[#D4D8DF] bg-white text-[#596270] hover:text-[#14181F]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredArcs.length === 0 ? (
            <div className="bg-white border border-[#E2E5E9] rounded-xl p-8 text-center text-xs text-[#596270]">
              Ainda nao ha tramas consolidadas nesta categoria. Avance alguns dias no Observatorio para que rivalidades, tribos e descobertas ganhem corpo.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredArcs.map((arc) => (
                <article
                  key={arc.id}
                  className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-[#ECEEF2] pb-2.5">
                    <h3 className="font-display text-base font-semibold text-[#14181F]">
                      {arc.title}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#0F5E6B] shrink-0">
                      {arc.statusLabel}
                    </span>
                  </div>

                  <ol className="space-y-2.5">
                    {arc.steps.map((st, idx) => (
                      <li key={idx} className="text-xs text-[#334155] flex gap-2.5">
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#0F5E6B] shrink-0 min-w-[78px]">
                          {st.when}
                        </span>
                        <span className="leading-relaxed">{st.text}</span>
                      </li>
                    ))}
                  </ol>

                  {arc.involvedIds.length > 0 && (
                    <div className="pt-2.5 border-t border-[#F1F3F5] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span className="text-[#6B7280]">Envolvidos:</span>
                      {arc.involvedIds.map((id) => {
                        const c = sim.characters.find((x) => x.id === id);
                        if (!c) return null;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onSelectCharacter(c.id)}
                            className="text-[#0F5E6B] font-semibold hover:underline"
                          >
                            {c.name} (#{c.slotNumber})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
