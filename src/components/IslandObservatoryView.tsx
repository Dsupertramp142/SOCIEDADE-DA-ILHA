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
import { ACTION_LABELS, ISLAND_PRESETS } from '../engine/presets';
import { getFiniteReservesPercent } from '../engine/simulationEngine';
import type {
  ActiveRule,
  ChronicleEvent,
  EventCategory,
  SimulationState,
} from '../types/simulation';
import { LivingIslandMap } from './LivingIslandMap';
import { RuleComposerPanel } from './RuleComposerPanel';
import { SocietyPillarsPanel } from './SocietyPillarsPanel';

type IslandObservatoryViewProps = {
  sim: SimulationState;
  isPlaying: boolean;
  playSpeed: 1 | 3 | 10;
  autoPauseEnabled: boolean;
  onTogglePlay: () => void;
  onChangePlaySpeed: (speed: 1 | 3 | 10) => void;
  onToggleAutoPause: () => void;
  onAdvanceDays: (days: number) => void;
  onApplyRule: (rule: Omit<ActiveRule, 'id'>) => void;
  onRemoveRule: (ruleId: string) => void;
  onSelectCharacter: (charId: string) => void;
  onGoToAvatarBuilder: () => void;
  onForkToCompare: () => void;
};

type SidePanelTab = 'cronica' | 'regras' | 'tribos';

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
  playSpeed,
  autoPauseEnabled,
  onTogglePlay,
  onChangePlaySpeed,
  onToggleAutoPause,
  onAdvanceDays,
  onApplyRule,
  onRemoveRule,
  onSelectCharacter,
  onGoToAvatarBuilder,
  onForkToCompare,
}) => {
  const [sideTab, setSideTab] = useState<SidePanelTab>('cronica');
  const [reportView, setReportView] = useState<'anuais' | 'ao_vivo'>('anuais');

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

  const renderEventCard = (evt: ChronicleEvent, compact = false) => {
    const involved = evt.involvedIds
      .map((id) => sim.characters.find((c) => c.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return (
      <article
        key={evt.id}
        className={`border border-[#E2E5E9] bg-white rounded-xl ${compact ? 'p-3.5 space-y-1.5' : 'p-4 space-y-2'}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0">{CATEGORY_ICON[evt.category]}</span>
            <h4 className="text-xs sm:text-sm font-semibold text-[#14181F] leading-snug">
              {evt.title}
            </h4>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#596270] whitespace-nowrap shrink-0">
            D{evt.day}/M{evt.month}/A{evt.year}
          </span>
        </div>

        <p className="text-xs text-[#1E293B] leading-relaxed">
          {evt.narrativeStory || evt.description}
        </p>

        {!compact && (
          <div className="text-[11px] text-[#596270]">
            <span className="font-semibold text-[#475569]">Causa ({CATEGORY_LABEL[evt.category]}):</span>{' '}
            {evt.causalNote}
          </div>
        )}

        {involved.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 border-t border-[#F1F3F5] text-[11px]">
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
    <div className="space-y-5">
      {/* Barra Superior de Jogo: Tempo, Velocidade e HUD Compacta */}
      <section className="bg-white border border-[#E2E5E9] rounded-xl px-4 py-3 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="font-display text-xl sm:text-2xl font-semibold text-[#14181F] font-mono-tabular leading-tight">
                Dia {sim.day} · Mes {sim.month} · Ano {sim.year}
              </div>
              <div className="text-[11px] text-[#596270] font-mono-tabular">
                {ISLAND_PRESETS[sim.presetId].name} · Seed #{sim.seed} · {sim.totalDaysElapsed} dias
              </div>
            </div>

            <div className="h-8 w-px bg-[#ECEEF2] hidden md:block" />

            {/* HUD Enxuta em Linha */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular text-[#334155]">
              <span>
                Vivos <strong className="text-[#14181F]">{aliveChars.length}</strong>
              </span>
              <span>
                Comida <strong className="text-[#14181F]">{totalFood}</strong>
              </span>
              <span>
                Agua <strong className="text-[#0F5E6B]">{totalWater}</strong>
              </span>
              <span>
                Reservas <strong className={finitePct <= 25 ? 'text-[#B91C1C]' : 'text-[#14181F]'}>{finitePct}%</strong>
              </span>
              <span>
                Tec <strong className="text-[#0F5E6B]">{sim.discoveries.length}/8</strong>
              </span>
              <span>
                Gini <strong className="text-[#14181F]">{latestSnap ? latestSnap.giniInequality.toFixed(2) : '0.00'}</strong>
              </span>
            </div>
          </div>

          {/* Controles de Jogo */}
          <div className="flex flex-wrap items-center gap-1.5">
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

            <div className="inline-flex items-center rounded-lg border border-[#D4D8DF] bg-[#FAFAFA] p-0.5">
              {([1, 3, 10] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onChangePlaySpeed(spd)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-mono-tabular font-semibold transition-colors ${
                    playSpeed === spd
                      ? 'bg-[#14181F] text-white'
                      : 'text-[#596270] hover:text-[#14181F]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleAutoPause}
              title="Pausa automaticamente quando um evento importante ou historico acontece"
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                autoPauseEnabled
                  ? 'border-[#0F5E6B] bg-[#F0F7F8] text-[#0F5E6B]'
                  : 'border-[#D4D8DF] bg-white text-[#596270]'
              }`}
            >
              <PauseCircle className="w-3.5 h-3.5" />
              Auto-pausa
            </button>

            <button
              type="button"
              onClick={() => onAdvanceDays(1)}
              className="px-2.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              +1D
            </button>
            <button
              type="button"
              onClick={() => onAdvanceDays(30)}
              className="px-2.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              +1M
            </button>
            <button
              type="button"
              onClick={() => onAdvanceDays(360)}
              className="px-2.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              +1A
            </button>
            <button
              type="button"
              onClick={() => onAdvanceDays(3600)}
              className="px-2.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              +10A
            </button>
          </div>
        </div>
      </section>

      {/* Palco Principal do Jogo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Coluna Esquerda: Mapa Vivo + Barra RPG do #101 */}
        <div className="lg:col-span-8 space-y-4">
          <LivingIslandMap
            sim={sim}
            isPlaying={isPlaying}
            onSelectCharacter={onSelectCharacter}
          />

          {/* Barra RPG do Avatar #101 */}
          <section className="bg-white border border-[#E2E5E9] rounded-xl p-4">
            {playerAvatar ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[#B45309] shrink-0" />
                    <span className="font-semibold text-sm text-[#14181F] truncate">
                      {playerAvatar.name} (#101)
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        playerAvatar.status === 'vivo' ? 'text-[#0F5E6B]' : 'text-[#B91C1C]'
                      }`}
                    >
                      · {playerAvatar.status === 'vivo' ? 'Vivo' : playerAvatar.status === 'exilado' ? 'Exilado' : 'Falecido'}
                    </span>
                  </div>
                  <div className="text-xs text-[#596270] truncate">
                    {playerAvatar.originRole} · {sim.sectors[playerAvatar.sectorId]?.name} ·{' '}
                    <span className="text-[#14181F] font-medium">
                      {ACTION_LABELS[playerAvatar.lastAction]}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#475569] truncate">
                    {playerAvatar.lastActionReason}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="grid grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                    <div className="bg-[#FAFAFA] border border-[#ECEEF2] rounded-md px-2.5 py-1.5">
                      <span className="text-[#6B7280] block font-sans">Saude</span>
                      <span className="font-semibold text-[#0F5E6B]">{Math.round(playerAvatar.needs.health)}</span>
                    </div>
                    <div className="bg-[#FAFAFA] border border-[#ECEEF2] rounded-md px-2.5 py-1.5">
                      <span className="text-[#6B7280] block font-sans">Fome</span>
                      <span className="font-semibold text-[#14181F]">{Math.round(playerAvatar.needs.hunger)}</span>
                    </div>
                    <div className="bg-[#FAFAFA] border border-[#ECEEF2] rounded-md px-2.5 py-1.5">
                      <span className="text-[#6B7280] block font-sans">Sede</span>
                      <span className="font-semibold text-[#14181F]">{Math.round(playerAvatar.needs.thirst)}</span>
                    </div>
                    <div className="bg-[#FAFAFA] border border-[#ECEEF2] rounded-md px-2.5 py-1.5">
                      <span className="text-[#6B7280] block font-sans">Estoque</span>
                      <span className="font-semibold text-[#B45309]">{playerAvatar.foodStock}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectCharacter(playerAvatar.id)}
                    className="px-3.5 py-2 rounded-lg border border-[#D4D8DF] text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] hover:text-[#0F5E6B] transition-colors whitespace-nowrap"
                  >
                    Ficha #101
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-[#0F5E6B]" />
                  <div>
                    <div className="text-xs font-semibold text-[#14181F]">
                      Jogue dentro da ilha como o Avatar #101
                    </div>
                    <div className="text-[11px] text-[#596270]">
                      Crie seu personagem com profissao e personalidade para acompanhar sua trajetoria no mapa.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onGoToAvatarBuilder}
                  className="px-4 py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] transition-colors whitespace-nowrap"
                >
                  Criar Avatar #101
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Coluna Direita: Abas de Cronica Rapida, Regras IA e Tribos */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden">
            <div className="grid grid-cols-3 border-b border-[#ECEEF2] bg-[#FAFAFA]">
              {(
                [
                  ['cronica', 'Diario'],
                  ['regras', `Regras (${sim.activeRules.length})`],
                  ['tribos', `Tribos (${sim.tribes.length})`],
                ] as Array<[SidePanelTab, string]>
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setSideTab(tabId)}
                  className={`py-2.5 px-2 text-xs font-semibold border-b-2 transition-colors truncate ${
                    sideTab === tabId
                      ? 'border-[#0F5E6B] text-[#0F5E6B] bg-white'
                      : 'border-transparent text-[#596270] hover:text-[#14181F]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {sideTab === 'cronica' && (
              <div className="p-3.5 space-y-2.5 max-h-[540px] overflow-y-auto">
                {sim.events.length === 0 ? (
                  <p className="text-xs text-[#6B7280] py-4 text-center">
                    Clique em Play ou +1D para ver os primeiros acontecimentos surgirem na ilha.
                  </p>
                ) : (
                  sim.events.slice(0, 14).map((evt) => renderEventCard(evt, true))
                )}
              </div>
            )}

            {sideTab === 'regras' && (
              <div className="p-1">
                <RuleComposerPanel
                  currentYear={sim.year}
                  activeRules={sim.activeRules}
                  onApplyRule={onApplyRule}
                  onRemoveRule={onRemoveRule}
                />
              </div>
            )}

            {sideTab === 'tribos' && (
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0F5E6B]" />
                    <span className="text-sm font-semibold text-[#14181F]">
                      Tribos e Leis
                    </span>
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
                            <span className="font-semibold text-[#14181F] inline-flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: tribe.color }}
                              />
                              {tribe.name}
                            </span>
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
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Pilares da Sociedade + Relatorios Anuais abaixo do palco */}
      <SocietyPillarsPanel sim={sim} onSelectCharacter={onSelectCharacter} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#14181F]">
              Arquivo de Relatorios da Ilha
            </h2>
            <p className="text-xs text-[#596270]">
              Historico anual consolidado e linha do tempo completa para consulta profunda.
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
              Todos os Eventos ({sim.events.length})
            </button>
          </div>
        </div>

        {reportView === 'anuais' ? (
          sim.yearlySnapshots.length === 0 ? (
            <div className="bg-white border border-[#E2E5E9] rounded-xl p-5 text-xs text-[#596270]">
              O primeiro Relatorio Anual consolidado sera fechado ao concluir o Mes 12 do Ano 1. Enquanto isso, acompanhe o mapa vivo e o Diario acima.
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

                  {snap.events.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {snap.events.map((evt) => renderEventCard(evt, false))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sim.events.slice(0, 50).map((evt) => renderEventCard(evt, false))}
          </div>
        )}
      </section>
    </div>
  );
};
