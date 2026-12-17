import React, { useState } from 'react';
import {
  AlertTriangle,
  Coins,
  Compass,
  Cpu,
  Flame,
  HeartHandshake,
  Pause,
  PauseCircle,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { ISLAND_PRESETS } from '../engine/presets';
import { getFiniteReservesPercent } from '../engine/simulationEngine';
import type {
  ActiveRule,
  ChronicleEvent,
  EventCategory,
  SectorId,
  SimulationState,
} from '../types/simulation';
import { RuleComposerPanel } from './RuleComposerPanel';
import { SocietyPillarsPanel } from './SocietyPillarsPanel';

type IslandObservatoryViewProps = {
  sim: SimulationState;
  isPlaying: boolean;
  autoPauseEnabled: boolean;
  onTogglePlay: () => void;
  onToggleAutoPause: () => void;
  onAdvanceDays: (days: number) => void;
  onApplyRule: (rule: Omit<ActiveRule, 'id'>) => void;
  onRemoveRule: (ruleId: string) => void;
  onSelectCharacter: (charId: string) => void;
  onGoToAvatarBuilder: () => void;
  onForkToCompare: () => void;
};

const CATEGORY_ICON: Record<EventCategory, React.ReactNode> = {
  politica: <Scale className="w-4 h-4 text-[#0F5E6B]" />,
  sobrevivencia: <Compass className="w-4 h-4 text-[#2F6F4E]" />,
  conflito: <Flame className="w-4 h-4 text-[#B91C1C]" />,
  familia: <HeartHandshake className="w-4 h-4 text-[#B45309]" />,
  catastrofe: <AlertTriangle className="w-4 h-4 text-[#DC2626]" />,
  regra_divina: <Sparkles className="w-4 h-4 text-[#0F5E6B]" />,
  saude: <ShieldAlert className="w-4 h-4 text-[#9A3412]" />,
  tecnologia: <Cpu className="w-4 h-4 text-[#0F5E6B]" />,
  economia: <Coins className="w-4 h-4 text-[#B45309]" />,
};

const CATEGORY_LABEL: Record<EventCategory, string> = {
  politica: 'Politica',
  sobrevivencia: 'Sobrevivencia',
  conflito: 'Conflito',
  familia: 'Geracoes',
  catastrofe: 'Catastrofe',
  regra_divina: 'Intervencao',
  saude: 'Saude',
  tecnologia: 'Tecnologia',
  economia: 'Economia',
};

export const IslandObservatoryView: React.FC<IslandObservatoryViewProps> = ({
  sim,
  isPlaying,
  autoPauseEnabled,
  onTogglePlay,
  onToggleAutoPause,
  onAdvanceDays,
  onApplyRule,
  onRemoveRule,
  onSelectCharacter,
  onGoToAvatarBuilder,
  onForkToCompare,
}) => {
  const [reportView, setReportView] = useState<'anuais' | 'ao_vivo'>('anuais');
  const [imgFailed, setImgFailed] = useState(false);

  const aliveChars = sim.characters.filter((c) => c.status === 'vivo');
  const playerAvatar = sim.playerAvatarId
    ? sim.characters.find((c) => c.id === sim.playerAvatarId) ?? null
    : null;

  const totalFood =
    Math.round(
      Object.values(sim.sectors).reduce((acc, s) => acc + s.wildFoodFinite + s.renewableFood, 0)
    ) + aliveChars.reduce((acc, c) => acc + c.foodStock, 0);
  const totalWater = Math.round(
    Object.values(sim.sectors).reduce((acc, s) => acc + s.waterAvailable, 0)
  );
  const finitePct = getFiniteReservesPercent(sim.sectors);
  const latestSnap = sim.yearlySnapshots[0];

  const countBySector = (sectorId: SectorId) =>
    aliveChars.filter((c) => c.sectorId === sectorId).length;

  const renderEventCard = (evt: ChronicleEvent) => {
    const involved = evt.involvedIds
      .map((id) => sim.characters.find((c) => c.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return (
      <article
        key={evt.id}
        className="border border-[#E2E5E9] bg-white rounded-xl p-4 space-y-2"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0">{CATEGORY_ICON[evt.category]}</span>
            <h4 className="text-sm font-semibold text-[#14181F] leading-snug">{evt.title}</h4>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#596270] whitespace-nowrap shrink-0">
            Dia {evt.day} · M{evt.month} · A{evt.year} · {CATEGORY_LABEL[evt.category]}
          </span>
        </div>

        <p className="text-xs text-[#1E293B] leading-relaxed">
          {evt.narrativeStory || evt.description}
        </p>

        <div className="text-[11px] text-[#596270]">
          <span className="font-semibold text-[#475569]">Causa:</span> {evt.causalNote}
        </div>

        {involved.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-[#F1F3F5] text-[11px]">
            <span className="text-[#6B7280]">Envolvidos:</span>
            {involved.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => onSelectCharacter(person.id)}
                className="text-[#0F5E6B] hover:underline font-medium"
              >
                {person.name} (#{person.slotNumber})
              </button>
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Barra de Controle Temporal */}
      <section className="bg-white border border-[#E2E5E9] rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-[#596270]">Calendario da Ilha</div>
            <div className="font-display text-2xl font-semibold text-[#14181F] font-mono-tabular">
              Dia {sim.day} · Mes {sim.month} · Ano {sim.year}
            </div>
          </div>
          <div className="h-8 w-px bg-[#ECEEF2] hidden sm:block" />
          <div className="text-xs text-[#596270] space-y-0.5">
            <div className="font-semibold text-[#14181F]">{ISLAND_PRESETS[sim.presetId].name}</div>
            <div className="font-mono-tabular">
              Seed #{sim.seed} · {sim.totalDaysElapsed} dias decorridos
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isPlaying
                ? 'bg-[#B45309] text-white hover:bg-[#92400E]'
                : 'bg-[#0F5E6B] text-white hover:bg-[#0C4C57]'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pausar' : 'Play'}
          </button>

          <button
            type="button"
            onClick={onToggleAutoPause}
            title="Pausa automaticamente quando um evento importante ou historico acontece"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              autoPauseEnabled
                ? 'border-[#0F5E6B] bg-[#F0F7F8] text-[#0F5E6B]'
                : 'border-[#D4D8DF] bg-white text-[#596270]'
            }`}
          >
            <PauseCircle className="w-3.5 h-3.5" />
            {autoPauseEnabled ? 'Auto-pausa: ON' : 'Auto-pausa: OFF'}
          </button>

          <button
            type="button"
            onClick={() => onAdvanceDays(1)}
            className="px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap shrink-0"
          >
            +1 Dia
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(30)}
            className="px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap shrink-0"
          >
            +1 Mes
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(360)}
            className="px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap shrink-0"
          >
            +1 Ano
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(3600)}
            className="px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap shrink-0"
          >
            +1 Decada
          </button>
        </div>
      </section>

      {/* Faixa de 4 Metricas da Ilha */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E5E9] rounded-xl p-4">
          <div className="text-xs text-[#596270]">Populacao Viva</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[#14181F] mt-1">
            {aliveChars.length}
          </div>
          <div className="text-xs text-[#596270] mt-1 font-mono-tabular">
            {sim.characters.filter((c) => c.status === 'morto').length} mortos ·{' '}
            {sim.characters.filter((c) => c.status === 'exilado').length} exilados
          </div>
        </div>

        <div className="bg-white border border-[#E2E5E9] rounded-xl p-4">
          <div className="text-xs text-[#596270]">Comida e Agua na Ilha</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[#14181F] mt-1">
            {totalFood} / {totalWater}
          </div>
          <div className="text-xs text-[#596270] mt-1 font-mono-tabular">
            Reservas finitas: {finitePct}% {latestSnap ? `· ${latestSnap.climate}` : ''}
          </div>
        </div>

        <div className="bg-white border border-[#E2E5E9] rounded-xl p-4">
          <div className="text-xs text-[#596270]">Organizacao e Tecnologia</div>
          <div className="text-base font-semibold text-[#14181F] mt-1.5 truncate">
            {latestSnap?.politicalRegime ?? 'Estado Natural (Sem Leis)'}
          </div>
          <div className="text-xs text-[#596270] mt-1.5 font-mono-tabular">
            {sim.tribes.length} tribos · {sim.discoveries.length} tecnologias
          </div>
        </div>

        <div className="bg-white border border-[#E2E5E9] rounded-xl p-4">
          <div className="text-xs text-[#596270]">Desigualdade e Saude</div>
          <div className="font-mono-tabular text-2xl font-semibold text-[#14181F] mt-1">
            Gini {latestSnap ? latestSnap.giniInequality.toFixed(2) : '0.00'}
          </div>
          <div className="text-xs text-[#596270] mt-1 font-mono-tabular">
            {aliveChars.filter((c) => Boolean(c.infectedWith)).length} casos de doenca ativos
          </div>
        </div>
      </section>

      {/* Palco Principal em 2 Colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda: Mapa de Setores + Estrutura da Sociedade + Relatorio Geral */}
        <div className="lg:col-span-8 space-y-6">
          {/* Cartografia e Setores */}
          <section className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden">
            <div className="relative h-52 sm:h-60 bg-[#DCE4E7]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/island_cartography_panorama_1797520932854.jpg"
                  alt="Mapa cartografico dos cinco setores da Ilha Autonoma"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#E4ECEF] text-[#0F5E6B] gap-2">
                  <Compass className="w-8 h-8" />
                  <span className="text-xs font-medium">Atlas Topografico da Ilha</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#14181F]/80 via-[#14181F]/25 to-transparent flex items-end p-5">
                <div className="text-white">
                  <h2 className="font-display text-xl font-semibold">Setores Estrategicos da Ilha</h2>
                  <p className="text-xs text-white/85 mt-0.5">
                    Recursos finitos limitados exigem oficios, migracao entre setores e inovacao natural para sustentar a ilha.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEEF2]">
              {Object.values(sim.sectors).map((sector) => {
                const pop = countBySector(sector.id);
                const waterCritical = sector.waterCapacity === 0 && sector.waterAvailable === 0;
                const sectorFood = Math.round(sector.wildFoodFinite + sector.renewableFood);
                const initSum =
                  sector.wildFoodInitial +
                  sector.looseWoodInitial +
                  sector.stoneInitial +
                  sector.oreInitial +
                  sector.rareHerbsInitial;
                const curSum =
                  sector.wildFoodFinite +
                  sector.looseWoodFinite +
                  sector.stoneFinite +
                  sector.oreFinite +
                  sector.rareHerbsFinite;
                const sectorFinitePct = initSum > 0 ? Math.round((curSum / initSum) * 100) : 0;

                return (
                  <div key={sector.id} className="p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-[#14181F] truncate">{sector.name}</div>
                    <div className="text-[11px] font-mono-tabular text-[#0F5E6B] font-medium">
                      {pop} habitantes
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#475569] space-y-0.5 pt-1">
                      <div className="flex justify-between">
                        <span>Comida</span>
                        <span className="font-semibold">{sectorFood}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Agua</span>
                        <span className={`font-semibold ${waterCritical ? 'text-[#B45309]' : ''}`}>
                          {waterCritical ? 'Sem fonte' : Math.round(sector.waterAvailable)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Finito</span>
                        <span className={`font-semibold ${sectorFinitePct <= 20 ? 'text-[#B91C1C]' : ''}`}>
                          {sectorFinitePct}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5 Pilares Clicaveis da Sociedade */}
          <SocietyPillarsPanel sim={sim} onSelectCharacter={onSelectCharacter} />

          {/* Relatorio Geral da Ilha */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#14181F]">
                  Relatorio Geral da Ilha
                </h2>
                <p className="text-xs text-[#596270]">
                  No inicio acompanha acoes basicas dia a dia; conforme evolui, destaca descobertas, leis e rupturas.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#EAECEF] rounded-lg">
                <button
                  type="button"
                  onClick={() => setReportView('anuais')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    reportView === 'anuais' ? 'bg-white text-[#14181F] shadow-xs' : 'text-[#596270]'
                  }`}
                >
                  Relatorios Anuais ({sim.yearlySnapshots.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReportView('ao_vivo')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    reportView === 'ao_vivo' ? 'bg-white text-[#14181F] shadow-xs' : 'text-[#596270]'
                  }`}
                >
                  Diario de Bordo ({sim.events.length})
                </button>
              </div>
            </div>

            {reportView === 'anuais' ? (
              sim.yearlySnapshots.length === 0 ? (
                <div className="bg-white border border-[#E2E5E9] rounded-xl p-6 space-y-3">
                  <div className="text-sm font-semibold text-[#14181F]">
                    Dia {sim.day} · Mes {sim.month} · Ano {sim.year}
                  </div>
                  <p className="text-xs text-[#596270] leading-relaxed">
                    Use <strong className="text-[#14181F]">Play</strong> (que pausa automaticamente em grandes marcos),{' '}
                    <strong className="text-[#14181F]">+1 Dia</strong>, <strong className="text-[#14181F]">+1 Mes</strong> ou{' '}
                    <strong className="text-[#14181F]">+1 Ano</strong>. Os eventos diarios ja estao na aba{' '}
                    <button
                      type="button"
                      onClick={() => setReportView('ao_vivo')}
                      className="text-[#0F5E6B] font-semibold hover:underline"
                    >
                      Diario de Bordo ({sim.events.length})
                    </button>
                    .
                  </p>
                  {sim.events.length > 0 && (
                    <div className="pt-2 space-y-3">{sim.events.slice(0, 4).map(renderEventCard)}</div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {sim.yearlySnapshots.map((snap) => (
                    <div
                      key={snap.year}
                      className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#ECEEF2] pb-3">
                        <div>
                          <div className="text-xs font-mono-tabular text-[#0F5E6B] font-semibold">
                            RELATORIO ANUAL · ANO {snap.year}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-[#14181F] mt-0.5">
                            {snap.headline}
                          </h3>
                        </div>
                        <div className="text-xs font-mono-tabular text-[#596270]">
                          {snap.populationAlive} vivos ({snap.adults} adultos, {snap.children} jovens, {snap.elders} idosos)
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs font-mono-tabular bg-[#FAFAFA] border border-[#ECEEF2] rounded-lg p-3">
                        <div>
                          <div className="text-[#6B7280] font-sans">Nascimentos</div>
                          <div className="font-semibold text-[#2F6F4E]">+{snap.birthsThisYear}</div>
                        </div>
                        <div>
                          <div className="text-[#6B7280] font-sans">Mortes / Exilios</div>
                          <div className="font-semibold text-[#B91C1C]">
                            {snap.deathsThisYear} / {snap.exilesThisYear}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#6B7280] font-sans">Furtos</div>
                          <div className="font-semibold text-[#14181F]">{snap.theftsThisYear}</div>
                        </div>
                        <div>
                          <div className="text-[#6B7280] font-sans">Conflitos</div>
                          <div className="font-semibold text-[#14181F]">{snap.conflictsThisYear}</div>
                        </div>
                        <div>
                          <div className="text-[#6B7280] font-sans">Trocas / Partilhas</div>
                          <div className="font-semibold text-[#0F5E6B]">
                            {snap.tradesThisYear} / {snap.sharesThisYear}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#6B7280] font-sans">Descobertas</div>
                          <div className="font-semibold text-[#B45309]">{snap.discoveriesThisYear}</div>
                        </div>
                      </div>

                      {snap.events.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {snap.events.map(renderEventCard)}
                        </div>
                      ) : (
                        <p className="text-xs text-[#6B7280]">
                          Ano relativamente estavel sem grandes rupturas politicas ou conflitos abertos.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-3">{sim.events.slice(0, 50).map(renderEventCard)}</div>
            )}
          </section>
        </div>

        {/* Coluna Direita: Avatar #101, Regras & Tribos */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Card Rapido Avatar #101 */}
          <section className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#0F5E6B]" />
                <h2 className="font-display text-base font-semibold text-[#14181F]">
                  Seu Avatar (#101)
                </h2>
              </div>
              <button
                type="button"
                onClick={onGoToAvatarBuilder}
                className="text-xs font-semibold text-[#0F5E6B] hover:underline"
              >
                {playerAvatar ? 'Editar / Linhagem' : 'Criar Avatar'}
              </button>
            </div>

            {playerAvatar ? (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <div className="text-sm font-semibold text-[#14181F]">{playerAvatar.name}</div>
                  <span
                    className={`text-xs font-semibold ${
                      playerAvatar.status === 'vivo' ? 'text-[#0F5E6B]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {playerAvatar.status === 'vivo'
                      ? 'Vivo'
                      : playerAvatar.status === 'exilado'
                      ? 'Exilado'
                      : 'Falecido'}
                  </span>
                </div>
                <div className="text-xs text-[#596270]">
                  {playerAvatar.age} anos · {playerAvatar.originRole} · {sim.sectors[playerAvatar.sectorId]?.name}
                </div>
                <div className="text-xs font-mono-tabular text-[#475569]">
                  Saude {Math.round(playerAvatar.needs.health)}/100 · Comida {playerAvatar.foodStock} · Filhos{' '}
                  {playerAvatar.childrenIds.length}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCharacter(playerAvatar.id)}
                  className="w-full py-2 rounded-lg border border-[#D4D8DF] text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] hover:text-[#0F5E6B] transition-colors"
                >
                  Abrir Relatorio Individual do #101
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#596270] leading-relaxed">
                  Voce ainda nao entrou na ilha. Crie o personagem #101 com sua profissao e personalidade e acompanhe seu destino no meio dos 100 naufragos.
                </p>
                <button
                  type="button"
                  onClick={onGoToAvatarBuilder}
                  className="w-full py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] transition-colors"
                >
                  Criar Personagem #101
                </button>
              </div>
            )}
          </section>

          {/* Painel de Regras com IA */}
          <RuleComposerPanel
            currentYear={sim.year}
            activeRules={sim.activeRules}
            onApplyRule={onApplyRule}
            onRemoveRule={onRemoveRule}
          />

          {/* Tribos e Leis Emergentes */}
          <section className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F5E6B]" />
                <h2 className="font-display text-base font-semibold text-[#14181F]">
                  Tribos e Leis ({sim.tribes.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={onForkToCompare}
                className="text-xs font-semibold text-[#0F5E6B] hover:underline"
              >
                Bifurcar A/B
              </button>
            </div>

            {sim.tribes.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                Nenhuma tribo formada ainda. Confianca mutua entre habitantes faz grupos surgirem naturalmente.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEEF2]">
                {sim.tribes.map((tribe) => {
                  const leader = sim.characters.find((c) => c.id === tribe.leaderId);
                  return (
                    <div key={tribe.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#14181F]">{tribe.name}</span>
                        <span className="font-mono-tabular text-[#596270]">{tribe.memberIds.length} membros</span>
                      </div>
                      <div className="text-[11px] text-[#596270]">
                        Lider:{' '}
                        {leader ? (
                          <button
                            type="button"
                            onClick={() => onSelectCharacter(leader.id)}
                            className="text-[#0F5E6B] hover:underline font-medium"
                          >
                            {leader.name}
                          </button>
                        ) : (
                          'Sem lider'
                        )}{' '}
                        · {sim.sectors[tribe.homeSectorId]?.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {sim.laws.length > 0 && (
              <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
                <div className="text-xs font-semibold text-[#14181F]">Leis Vigentes</div>
                {sim.laws.map((law) => (
                  <div key={law.id} className="text-xs text-[#334155]">
                    <span className="font-semibold">{law.title}</span>{' '}
                    <span className="text-[11px] text-[#6B7280]">
                      (Ano {law.yearEnacted} · {law.proposedByName})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
