import React, { useState } from 'react';
import { AlertTriangle, Check, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { QUICK_RULE_PRESETS } from '../engine/presets';
import type { ActiveRule } from '../types/simulation';

type PendingRule = Omit<ActiveRule, 'id'>;

type RuleComposerPanelProps = {
  currentYear: number;
  activeRules: ActiveRule[];
  onApplyRule: (rule: PendingRule) => void;
  onRemoveRule: (ruleId: string) => void;
};

export const RuleComposerPanel: React.FC<RuleComposerPanelProps> = ({
  currentYear,
  activeRules,
  onApplyRule,
  onRemoveRule,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingRule, setPendingRule] = useState<PendingRule | null>(null);

  async function handleInterpret(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setLoading(true);
    setErrorMsg(null);
    setPendingRule(null);

    try {
      const res = await fetch('/api/interpret-rule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Nao foi possivel interpretar a regra.');
        return;
      }

      setPendingRule({
        title: data.title,
        originalPrompt: trimmed,
        category: data.category,
        durationYears: data.durationYears ?? null,
        remainingDays: typeof data.durationYears === 'number' ? data.durationYears * 360 : null,
        appliedYear: currentYear,
        appliedByAI: true,
        explanation: data.explanation,
        modifiers: data.modifiers,
      });
    } catch {
      setErrorMsg('Erro de conexao com o servidor ao traduzir a regra.');
    } finally {
      setLoading(false);
    }
  }

  function confirmPending() {
    if (!pendingRule) return;
    onApplyRule(pendingRule);
    setPendingRule(null);
    setPrompt('');
  }

  return (
    <section className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-[#14181F]">
          Regras e Catastrofes
        </h2>
        <p className="text-xs text-[#596270] mt-1 leading-relaxed">
          Escreva qualquer regra ou evento em portugues. A IA converte sua ideia em parametros matematicos antes de aplicar no motor.
        </p>
      </div>

      <form onSubmit={handleInterpret} className="space-y-3">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder='Ex: "Todo ano a pessoa mais pobre e mandada embora" ou "Inverno rigoroso por 2 anos"'
          className="w-full rounded-lg border border-[#D4D8DF] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#14181F] placeholder:text-[#848E9C] focus:outline-none focus:border-[#0F5E6B] focus:bg-white transition-colors"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[#6B7280]">Traducao unica para equacoes do motor</span>
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {loading ? 'Traduzindo...' : 'Interpretar Regra'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {pendingRule && (
        <div className="rounded-lg border border-[#0F5E6B]/40 bg-[#F0F7F8] p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#14181F]">{pendingRule.title}</h3>
            <span className="text-xs text-[#0F5E6B] font-medium capitalize">
              {pendingRule.category} · {pendingRule.durationYears ? `${pendingRule.durationYears} anos` : 'Permanente'}
            </span>
          </div>
          <p className="text-xs text-[#334155] leading-relaxed">{pendingRule.explanation}</p>
          <div className="text-[11px] font-mono-tabular text-[#475569] space-y-0.5 pt-1 border-t border-[#0F5E6B]/15">
            {pendingRule.modifiers.worldModifiers.singleWaterSource && <div>• Fonte unica de agua ativa</div>}
            {typeof pendingRule.modifiers.worldModifiers.foodRegenMultiplier === 'number' &&
              pendingRule.modifiers.worldModifiers.foodRegenMultiplier !== 1 && (
                <div>• Regeneracao de comida: x{pendingRule.modifiers.worldModifiers.foodRegenMultiplier}</div>
              )}
            {pendingRule.modifiers.worldModifiers.climateSeverity &&
              pendingRule.modifiers.worldModifiers.climateSeverity !== 'normal' && (
                <div>• Clima: {pendingRule.modifiers.worldModifiers.climateSeverity}</div>
              )}
            {pendingRule.modifiers.worldModifiers.diseaseOutbreak && (
              <div>• Surto biologico: {pendingRule.modifiers.worldModifiers.diseaseOutbreak.name}</div>
            )}
            {pendingRule.modifiers.societyModifiers.theftAllowed && <div>• Furto permitido (sem punicao legal)</div>}
            {pendingRule.modifiers.societyModifiers.forcedEqualSharing && <div>• Partilha igualitaria obrigatoria</div>}
            {pendingRule.modifiers.annualTrigger.type !== 'none' && (
              <div>• Gatilho anual: {pendingRule.modifiers.annualTrigger.type}</div>
            )}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={confirmPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              Aplicar na Ilha
            </button>
            <button
              type="button"
              onClick={() => setPendingRule(null)}
              className="px-3 py-1.5 rounded-lg border border-[#D4D8DF] bg-white text-xs font-medium text-[#475569] hover:text-[#14181F] transition-colors whitespace-nowrap"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
        <div className="text-xs font-medium text-[#596270]">Atalhos rapidos (sem custo de API)</div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_RULE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onApplyRule(preset.build(currentYear))}
              className="px-2.5 py-1.5 rounded-md border border-[#E2E5E9] bg-[#F8F9FA] text-xs font-medium text-[#334155] hover:border-[#0F5E6B] hover:text-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {activeRules.length > 0 && (
        <div className="pt-3 border-t border-[#ECEEF2] space-y-2.5">
          <div className="text-xs font-medium text-[#596270]">
            Condicoes ativas ({activeRules.length})
          </div>
          <div className="divide-y divide-[#ECEEF2]">
            {activeRules.map((rule) => (
              <div key={rule.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#14181F]">{rule.title}</div>
                  <div className="text-[11px] text-[#596270] mt-0.5 leading-snug">{rule.explanation}</div>
                  <div className="text-[11px] font-mono-tabular text-[#6B7280] mt-1">
                    Ano {rule.appliedYear} ·{' '}
                    {rule.remainingDays !== null
                      ? `${Math.ceil(rule.remainingDays / 30)} meses (${rule.remainingDays} dias)`
                      : 'Permanente'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveRule(rule.id)}
                  title="Revogar regra"
                  className="p-1.5 rounded-md text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
