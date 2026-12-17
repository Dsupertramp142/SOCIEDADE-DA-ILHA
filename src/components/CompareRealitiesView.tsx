import React from 'react';
import { Copy, FastForward, Trash2 } from 'lucide-react';
import { getFiniteReservesPercent } from '../engine/simulationEngine';
import { RuleComposerPanel } from './RuleComposerPanel';
import type { ActiveRule, SimulationState } from '../types/simulation';

type CompareRealitiesViewProps = {
  realityA: SimulationState;
  realityB: SimulationState | null;
  onForkReality: () => void;
  onDiscardRealityB: () => void;
  onAdvanceBoth: (days: number) => void;
  onApplyRuleB: (rule: Omit<ActiveRule, 'id'>) => void;
  onRemoveRuleB: (ruleId: string) => void;
};

export const CompareRealitiesView: React.FC<CompareRealitiesViewProps> = ({
  realityA,
  realityB,
  onForkReality,
  onDiscardRealityB,
  onAdvanceBoth,
  onApplyRuleB,
  onRemoveRuleB,
}) => {
  if (!realityB) {
    return (
      <div className="bg-white border border-[#E2E5E9] rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#14181F]">
          Comparacao de Realidades (A vs B)
        </h1>
        <p className="text-sm text-[#596270] leading-relaxed">
          Clone a realidade atual no Dia{' '}
          <span className="font-mono-tabular font-semibold">
            {realityA.day} · Mes {realityA.month} · Ano {realityA.year}
          </span>{' '}
          para criar uma linha temporal paralela com exatamente os mesmos habitantes, memorias e semente aleatoria — e teste uma regra diferente apenas na Realidade B.
        </p>
        <button
          type="button"
          onClick={onForkReality}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5E6B] text-white text-sm font-semibold hover:bg-[#0C4C57] transition-colors"
        >
          <Copy className="w-4 h-4" />
          Clonar Realidade Atual (Criar Realidade B)
        </button>
      </div>
    );
  }

  const snapA = realityA.yearlySnapshots[0];
  const snapB = realityB.yearlySnapshots[0];
  const aliveA = realityA.characters.filter((c) => c.status === 'vivo').length;
  const aliveB = realityB.characters.filter((c) => c.status === 'vivo').length;

  const deathsA = realityA.characters.filter((c) => c.status === 'morto').length;
  const deathsB = realityB.characters.filter((c) => c.status === 'morto').length;
  const exilesA = realityA.characters.filter((c) => c.status === 'exilado').length;
  const exilesB = realityB.characters.filter((c) => c.status === 'exilado').length;

  const rows = [
    {
      label: 'Data simulada',
      a: `D${realityA.day} · M${realityA.month} · A${realityA.year}`,
      b: `D${realityB.day} · M${realityB.month} · A${realityB.year}`,
    },
    { label: 'Populacao viva', a: `${aliveA}`, b: `${aliveB}` },
    { label: 'Total de mortes acumuladas', a: `${deathsA}`, b: `${deathsB}` },
    { label: 'Total de exilios', a: `${exilesA}`, b: `${exilesB}` },
    { label: 'Tecnologias descobertas', a: `${realityA.discoveries.length}`, b: `${realityB.discoveries.length}` },
    {
      label: 'Reservas finitas restantes',
      a: `${getFiniteReservesPercent(realityA.sectors)}%`,
      b: `${getFiniteReservesPercent(realityB.sectors)}%`,
    },
    {
      label: 'Regime politico (ultimo ano)',
      a: snapA?.politicalRegime ?? 'Estado inicial',
      b: snapB?.politicalRegime ?? 'Estado inicial',
    },
    { label: 'Tribos ativas', a: `${realityA.tribes.length}`, b: `${realityB.tribes.length}` },
    {
      label: 'Desigualdade (Gini)',
      a: snapA ? snapA.giniInequality.toFixed(2) : '0.00',
      b: snapB ? snapB.giniInequality.toFixed(2) : '0.00',
    },
    { label: 'Furtos no ultimo ano', a: `${snapA?.theftsThisYear ?? 0}`, b: `${snapB?.theftsThisYear ?? 0}` },
    { label: 'Conflitos no ultimo ano', a: `${snapA?.conflictsThisYear ?? 0}`, b: `${snapB?.conflictsThisYear ?? 0}` },
    { label: 'Regras impostas ativas', a: `${realityA.activeRules.length}`, b: `${realityB.activeRules.length}` },
  ];

  const histA = [...realityA.yearlySnapshots].reverse();
  const histB = [...realityB.yearlySnapshots].reverse();
  const maxPoints = Math.max(histA.length, histB.length, 2);
  const maxPop = Math.max(
    100,
    ...histA.map((s) => s.populationAlive),
    ...histB.map((s) => s.populationAlive)
  );

  const toPolyline = (list: typeof histA) =>
    list
      .map((s, idx) => {
        const x = (idx / Math.max(1, maxPoints - 1)) * 560 + 20;
        const y = 160 - (s.populationAlive / maxPop) * 140;
        return `${x},${y}`;
      })
      .join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E2E5E9] rounded-xl p-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#14181F]">
            Experimento Paralelo: Realidade A vs Realidade B
          </h1>
          <p className="text-sm text-[#596270] mt-0.5">
            Avance ambas simultaneamente e observe como uma regra diferente altera o destino da mesma populacao.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAdvanceBoth(360)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] transition-colors whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" />
            +1 Ano em Ambas
          </button>
          <button
            type="button"
            onClick={() => onAdvanceBoth(1800)}
            className="px-3.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
          >
            +5 Anos em Ambas
          </button>
          <button
            type="button"
            onClick={() => onAdvanceBoth(3600)}
            className="px-3.5 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
          >
            +1 Decada em Ambas
          </button>
          <button
            type="button"
            onClick={onDiscardRealityB}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DC2626]/30 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Encerrar B
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] border-b border-[#E2E5E9]">
                <tr>
                  <th className="py-3 px-4 font-semibold text-[#475569]">Indicador</th>
                  <th className="py-3 px-4 font-semibold text-[#0F5E6B]">Realidade A (Principal)</th>
                  <th className="py-3 px-4 font-semibold text-[#B45309]">Realidade B (Experimento)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2] font-mono-tabular">
                {rows.map((r) => (
                  <tr key={r.label}>
                    <td className="py-2.5 px-4 font-sans text-[#334155] font-medium">{r.label}</td>
                    <td className="py-2.5 px-4 text-[#14181F] font-semibold">{r.a}</td>
                    <td className="py-2.5 px-4 text-[#14181F] font-semibold">{r.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#14181F]">Curva Populacional Comparada</h2>
              <div className="flex items-center gap-4 text-xs">
                <span className="text-[#0F5E6B] font-semibold">— Realidade A</span>
                <span className="text-[#B45309] font-semibold">— Realidade B</span>
              </div>
            </div>
            {histA.length < 2 && histB.length < 2 ? (
              <p className="text-xs text-[#6B7280] py-6">
                Avance pelo menos 2 anos completos em ambas para visualizar a curva comparativa.
              </p>
            ) : (
              <svg viewBox="0 0 600 180" className="w-full h-44 overflow-visible">
                <line x1="20" y1="20" x2="20" y2="160" stroke="#E2E5E9" strokeWidth="1" />
                <line x1="20" y1="160" x2="580" y2="160" stroke="#E2E5E9" strokeWidth="1" />
                {histA.length >= 2 && (
                  <polyline fill="none" stroke="#0F5E6B" strokeWidth="2.5" points={toPolyline(histA)} />
                )}
                {histB.length >= 2 && (
                  <polyline fill="none" stroke="#B45309" strokeWidth="2.5" points={toPolyline(histB)} />
                )}
              </svg>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="mb-2 text-xs font-semibold text-[#B45309]">
            Modificar apenas Realidade B
          </div>
          <RuleComposerPanel
            currentYear={realityB.year}
            activeRules={realityB.activeRules}
            onApplyRule={onApplyRuleB}
            onRemoveRule={onRemoveRuleB}
          />
        </div>
      </div>
    </div>
  );
};
