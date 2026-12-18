import React, { useState } from 'react';
import {
  Compass,
  Coins,
  Cpu,
  HeartHandshake,
  Landmark,
} from 'lucide-react';
import { TECH_CATALOG } from '../engine/presets';
import { getFiniteReservesPercent } from '../engine/simulationEngine';
import type { SimulationState } from '../types/simulation';

type PillarId = 'politico' | 'economico' | 'social' | 'tecnologia' | 'cultura';

type SocietyPillarsPanelProps = {
  sim: SimulationState;
  onSelectCharacter: (charId: string) => void;
};

const PILLARS: Array<{ id: PillarId; label: string; icon: React.ReactNode }> = [
  { id: 'politico', label: 'Politico', icon: <Landmark className="w-3.5 h-3.5" /> },
  { id: 'economico', label: 'Economico', icon: <Coins className="w-3.5 h-3.5" /> },
  { id: 'social', label: 'Social e Geracoes', icon: <HeartHandshake className="w-3.5 h-3.5" /> },
  { id: 'tecnologia', label: 'Tecnologia', icon: <Cpu className="w-3.5 h-3.5" /> },
  { id: 'cultura', label: 'Cultura', icon: <Compass className="w-3.5 h-3.5" /> },
];

export const SocietyPillarsPanel: React.FC<SocietyPillarsPanelProps> = ({
  sim,
  onSelectCharacter,
}) => {
  const [activePillar, setActivePillar] = useState<PillarId>('politico');

  const alive = sim.characters.filter((c) => c.status === 'vivo');
  const latestSnap = sim.yearlySnapshots[0];
  const sectors = Object.values(sim.sectors);

  const sumFinite = (key: 'wildFoodFinite' | 'looseWoodFinite' | 'stoneFinite' | 'oreFinite' | 'rareHerbsFinite') =>
    sectors.reduce((acc, s) => acc + s[key], 0);
  const sumInitial = (key: 'wildFoodInitial' | 'looseWoodInitial' | 'stoneInitial' | 'oreInitial' | 'rareHerbsInitial') =>
    sectors.reduce((acc, s) => acc + s[key], 0);

  const resourceBars = [
    {
      label: 'Alimento silvestre finito',
      current: Math.round(sumFinite('wildFoodFinite')),
      initial: Math.max(1, sumInitial('wildFoodInitial')),
      note: 'Coleta e caca iniciais (nao regeneram)',
    },
    {
      label: 'Madeira solta na ilha',
      current: Math.round(sumFinite('looseWoodFinite')),
      initial: Math.max(1, sumInitial('looseWoodInitial')),
      note: 'Usada em abrigos e canoas',
    },
    {
      label: 'Pedra e rocha trabalhavel',
      current: Math.round(sumFinite('stoneFinite')),
      initial: Math.max(1, sumInitial('stoneInitial')),
      note: 'Base para ferramentas e pocos',
    },
    {
      label: 'Minerio bruto',
      current: Math.round(sumFinite('oreFinite')),
      initial: Math.max(1, sumInitial('oreInitial')),
      note: 'Exige extracao e metalurgia',
    },
    {
      label: 'Ervas medicinais raras',
      current: Math.round(sumFinite('rareHerbsFinite')),
      initial: Math.max(1, sumInitial('rareHerbsInitial')),
      note: 'Aceleram curas contra febres',
    },
  ];

  const finitePct = getFiniteReservesPercent(sim.sectors);
  const totalFarms = sectors.reduce((acc, s) => acc + s.farmPlotsDeveloped, 0);
  const totalWells = sectors.filter((s) => s.wellBuilt).length;

  const youths = alive.filter((c) => c.age < 18).length;
  const adults = alive.filter((c) => c.age >= 18 && c.age < 60).length;
  const elders = alive.filter((c) => c.age >= 60).length;
  const marriedCount = alive.filter((c) => Boolean(c.spouseId)).length;
  const maxGen = alive.reduce((m, c) => Math.max(m, c.generation), 1);

  let trustSum = 0;
  let trustPairs = 0;
  for (const c of alive) {
    for (const rel of Object.values(c.relationships)) {
      trustSum += rel.trust;
      trustPairs += 1;
    }
  }
  const avgTrust = trustPairs > 0 ? Math.round(trustSum / trustPairs) : 0;

  return (
    <section className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-[#ECEEF2] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#14181F]">
            Estrutura da Sociedade
          </h2>
          <p className="text-xs text-[#596270]">
            Clique em um setor social para acompanhar evolucao politica, economica, demografica, tecnica e cultural.
          </p>
        </div>
        <span className="text-xs font-mono-tabular text-[#0F5E6B] font-semibold">
          {sim.discoveries.length}/{TECH_CATALOG.length} tecnologias · Reservas {finitePct}%
        </span>
      </div>

      <div className="flex overflow-x-auto border-b border-[#ECEEF2] bg-[#FAFAFA] px-2">
        {PILLARS.map((p) => {
          const active = activePillar === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePillar(p.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#0F5E6B] text-[#0F5E6B] bg-white'
                  : 'border-transparent text-[#596270] hover:text-[#14181F]'
              }`}
            >
              {p.icon}
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="p-5">
        {activePillar === 'politico' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Regime Atual</div>
                <div className="font-semibold text-[#14181F] mt-1">
                  {latestSnap?.politicalRegime ??
                    (sim.tribes.length === 0 ? 'Estado Natural (Sem Leis)' : 'Pluralismo Tribal')}
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Grupos Organizados</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {sim.tribes.length} tribos ativas
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Normas Vigentes</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {sim.laws.length} leis espontaneas · {sim.activeRules.length} regras
                </div>
              </div>
            </div>

            {sim.tribes.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#14181F]">Tribos, Regimes e Diplomacia</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {sim.tribes.map((tribe) => {
                    const leader = sim.characters.find((c) => c.id === tribe.leaderId);
                    const warCount = Object.values(tribe.relations ?? {}).filter((r) => r.status === 'guerra').length;
                    const allyCount = Object.values(tribe.relations ?? {}).filter((r) => r.status === 'alianca').length;
                    return (
                      <div
                        key={tribe.id}
                        className="border border-[#E2E5E9] rounded-lg p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#14181F] truncate flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: tribe.color }}
                            />
                            {tribe.name}
                          </div>
                          <div className="text-[11px] text-[#596270]">
                            Base: {sim.sectors[tribe.homeSectorId]?.name} · Governanca:{' '}
                            <span className={tribe.governance === 'tirania' ? 'text-[#B91C1C] font-semibold' : ''}>
                              {tribe.governance}
                            </span>
                          </div>
                          {leader && (
                            <div className="text-[11px] text-[#475569] mt-0.5">
                              Lider:{' '}
                              <button
                                type="button"
                                onClick={() => onSelectCharacter(leader.id)}
                                className="text-[#0F5E6B] font-medium hover:underline"
                              >
                                {leader.name} (#{leader.slotNumber})
                              </button>
                            </div>
                          )}
                          {(warCount > 0 || allyCount > 0) && (
                            <div className="text-[11px] mt-0.5">
                              {warCount > 0 && (
                                <span className="text-[#B91C1C] font-semibold mr-2">
                                  Em guerra ({warCount})
                                </span>
                              )}
                              {allyCount > 0 && (
                                <span className="text-[#2F6F4E] font-medium">
                                  Aliancas ({allyCount})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="font-mono-tabular font-semibold text-[#0F5E6B] shrink-0">
                          {tribe.memberIds.length} membros
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6B7280]">
                Ainda nao ha tribos consolidadas. Conforme os habitantes interagem, liderancas naturais formam grupos e leis.
              </p>
            )}

            {sim.laws.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#ECEEF2]">
                <div className="text-xs font-semibold text-[#14181F]">Leis Espontaneas e Decretos</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {sim.laws.map((law) => (
                    <div
                      key={law.id}
                      className="border border-[#E2E5E9] rounded-lg p-3 bg-[#FAFAFA] space-y-1 text-xs"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#14181F]">{law.title}</span>
                        <span
                          className={`text-[10px] font-semibold uppercase ${
                            law.category === 'tirania' || law.category === 'rancor' || law.category === 'capricho'
                              ? 'text-[#B91C1C]'
                              : 'text-[#0F5E6B]'
                          }`}
                        >
                          {law.category ?? (law.isUserRule ? 'observador' : 'ordem')}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] leading-snug">{law.description}</p>
                      <div className="text-[10px] text-[#6B7280]">
                        Por {law.proposedByName} · Ano {law.yearEnacted}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activePillar === 'economico' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Reservas Finitas</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">{finitePct}% restantes</div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Lavouras / Pocos</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {totalFarms} rocas · {totalWells} pocos
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Comercio (Ciclo Atual)</div>
                <div className="font-mono-tabular font-semibold text-[#0F5E6B] mt-1">
                  {sim.currentYearTracker?.trades ?? 0} trocas
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Desigualdade (Gini)</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {latestSnap ? latestSnap.giniInequality.toFixed(2) : '0.00'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {resourceBars.map((res) => {
                const pct = Math.max(0, Math.min(100, Math.round((res.current / res.initial) * 100)));
                return (
                  <div key={res.label} className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#14181F]">
                        {res.label}{' '}
                        <span className="text-[11px] font-normal text-[#6B7280]">· {res.note}</span>
                      </span>
                      <span className="font-mono-tabular text-[#475569]">
                        {res.current} / {res.initial} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#ECEEF2] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          pct <= 20 ? 'bg-[#B91C1C]' : pct <= 45 ? 'bg-[#B45309]' : 'bg-[#0F5E6B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activePillar === 'social' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Piramide Etaria</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {adults} adultos · {youths} jovens · {elders} idosos
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Geracoes na Ilha</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  Ate G{maxGen}
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Familias Formadas</div>
                <div className="font-mono-tabular font-semibold text-[#14181F] mt-1">
                  {Math.floor(marriedCount / 2)} casais ativos
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
                <div className="text-[#596270]">Confianca Media</div>
                <div className="font-mono-tabular font-semibold text-[#0F5E6B] mt-1">
                  {avgTrust >= 0 ? `+${avgTrust}` : avgTrust}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular border-t border-[#ECEEF2] pt-3">
              <div>
                <span className="text-[#596270] font-sans block">Nascimentos (ciclo)</span>
                <span className="font-semibold text-[#2F6F4E]">+{sim.currentYearTracker?.births ?? 0}</span>
              </div>
              <div>
                <span className="text-[#596270] font-sans block">Partilhas (ciclo)</span>
                <span className="font-semibold text-[#0F5E6B]">{sim.currentYearTracker?.shares ?? 0}</span>
              </div>
              <div>
                <span className="text-[#596270] font-sans block">Furtos (ciclo)</span>
                <span className="font-semibold text-[#B45309]">{sim.currentYearTracker?.thefts ?? 0}</span>
              </div>
              <div>
                <span className="text-[#596270] font-sans block">Conflitos (ciclo)</span>
                <span className="font-semibold text-[#B91C1C]">{sim.currentYearTracker?.conflicts ?? 0}</span>
              </div>
            </div>
          </div>
        )}

        {activePillar === 'tecnologia' && (
          <div className="space-y-3">
            <p className="text-xs text-[#596270]">
              Descobertas emergem naturalmente conforme os habitantes praticam oficios, acumulam experiencia e experimentam por ambicao ou curiosidade propria.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {TECH_CATALOG.map((tech) => {
                const found = sim.discoveries.find((d) => d.id === tech.id);
                return (
                  <div
                    key={tech.id}
                    className={`border rounded-lg p-3.5 space-y-1.5 ${
                      found ? 'border-[#0F5E6B]/40 bg-[#F4F9FA]' : 'border-[#E2E5E9] bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-xs font-semibold text-[#14181F]">{tech.name}</div>
                      <span
                        className={`text-[11px] font-mono-tabular font-semibold ${
                          found ? 'text-[#0F5E6B]' : 'text-[#6B7280]'
                        }`}
                      >
                        {found
                          ? `Ano ${found.discoveredYear} (M${found.discoveredMonth})`
                          : 'Nao descoberta'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#475569] leading-snug">
                      {found ? tech.effectSummary : tech.description}
                    </p>
                    {found ? (
                      <div className="text-[11px] text-[#334155] pt-1 border-t border-[#0F5E6B]/15">
                        Inventor:{' '}
                        <button
                          type="button"
                          onClick={() => onSelectCharacter(found.discoveredById)}
                          className="text-[#0F5E6B] font-semibold hover:underline"
                        >
                          {found.discoveredByName}
                        </button>{' '}
                        ({found.discoveredByRole}) ·{' '}
                        {found.knownIslandWide
                          ? 'Dominio geral na ilha'
                          : `${found.knownByTribeIds.length} tribo(s)`}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#6B7280]">
                        Afinidade: {tech.affinityRoles.slice(0, 2).join(', ')}
                        {tech.requiredTech ? ` · Requer: ${TECH_CATALOG.find((t) => t.id === tech.requiredTech)?.name}` : ''}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activePillar === 'cultura' && (
          <div className="space-y-4">
            <div className="border border-[#ECEEF2] rounded-lg p-4 bg-[#FAFAFA] space-y-1.5">
              <div className="text-xs font-semibold text-[#0F5E6B]">Traco Cultural Dominante</div>
              <div className="font-display text-lg font-semibold text-[#14181F]">
                {sim.culture.identityTitle}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">{sim.culture.summary}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="border border-[#ECEEF2] rounded-lg p-3">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#596270]">Cooperacao</span>
                  <span className="font-mono-tabular font-semibold text-[#0F5E6B]">
                    {sim.culture.cooperationScore}/100
                  </span>
                </div>
                <div className="h-1.5 bg-[#ECEEF2] rounded-full overflow-hidden">
                  <div className="h-full bg-[#0F5E6B]" style={{ width: `${sim.culture.cooperationScore}%` }} />
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#596270]">Marcialidade / Tensao</span>
                  <span className="font-mono-tabular font-semibold text-[#B91C1C]">
                    {sim.culture.martialScore}/100
                  </span>
                </div>
                <div className="h-1.5 bg-[#ECEEF2] rounded-full overflow-hidden">
                  <div className="h-full bg-[#B91C1C]" style={{ width: `${sim.culture.martialScore}%` }} />
                </div>
              </div>
              <div className="border border-[#ECEEF2] rounded-lg p-3">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#596270]">Espirito Inovador</span>
                  <span className="font-mono-tabular font-semibold text-[#B45309]">
                    {sim.culture.innovationScore}/100
                  </span>
                </div>
                <div className="h-1.5 bg-[#ECEEF2] rounded-full overflow-hidden">
                  <div className="h-full bg-[#B45309]" style={{ width: `${sim.culture.innovationScore}%` }} />
                </div>
              </div>
            </div>

            {sim.culture.values.length > 0 && (
              <div className="text-xs text-[#334155]">
                <span className="font-semibold text-[#14181F]">Valores observados: </span>
                {sim.culture.values.join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
