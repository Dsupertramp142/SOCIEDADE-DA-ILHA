import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  FastForward,
  Loader2,
  PauseCircle,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { Character, ChronicleEvent, StoryTone } from '../types/simulation';

type EventPauseModalProps = {
  event: ChronicleEvent;
  characters: Character[];
  onContinuePlay: () => void;
  onStepDays: (days: number) => void;
  onDisableAutoPause: () => void;
  onSelectCharacter: (charId: string) => void;
  onCloseOnly: () => void;
};

const TONE_LABEL: Record<StoryTone, string> = {
  empolgante: 'Marco Empolgante',
  dramatico: 'Virada Dramatica',
  triste: 'Acontecimento Grave',
  tenso: 'Alerta de Tensao',
};

const TONE_TEXT_COLOR: Record<StoryTone, string> = {
  empolgante: 'text-[#0F5E6B]',
  dramatico: 'text-[#B45309]',
  triste: 'text-[#991B1B]',
  tenso: 'text-[#9A3412]',
};

export const EventPauseModal: React.FC<EventPauseModalProps> = ({
  event,
  characters,
  onContinuePlay,
  onStepDays,
  onDisableAutoPause,
  onSelectCharacter,
  onCloseOnly,
}) => {
  const [aiChronicle, setAiChronicle] = useState<string | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const involved = event.involvedIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is Character => Boolean(c));

  async function handleExpandWithAI() {
    setLoadingAI(true);
    setAiError(null);
    try {
      const context = involved
        .map((p) => `${p.name} (${p.age} anos, ${p.originRole}, ${p.archetype})`)
        .join('; ');
      const res = await fetch('/api/narrate-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: event.title,
          description: event.description,
          causalNote: event.causalNote,
          tone: event.tone,
          context,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Nao foi possivel expandir a cronica.');
        return;
      }
      setAiChronicle(data.chronicle);
    } catch {
      setAiError('Erro de conexao ao solicitar narracao da IA.');
    } finally {
      setLoadingAI(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#14181F]/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E5E9] rounded-xl max-w-xl w-full shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ECEEF2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0F5E6B]" />
            <span className={`text-xs font-semibold ${TONE_TEXT_COLOR[event.tone]}`}>
              {TONE_LABEL[event.tone]}
            </span>
            <span className="text-xs font-mono-tabular text-[#6B7280]">
              · Dia {event.day} · Mes {event.month} · Ano {event.year}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseOnly}
            className="p-1 rounded-md text-[#6B7280] hover:text-[#14181F] hover:bg-[#F3F4F6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#14181F] leading-snug">
            {event.title}
          </h2>

          <div className="rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] p-4 space-y-2">
            <p className="text-sm text-[#1E293B] leading-relaxed">
              {aiChronicle ?? event.narrativeStory}
            </p>
            {aiChronicle && (
              <div className="text-[11px] font-medium text-[#0F5E6B]">
                Cronica expandida pelo narrador da ilha
              </div>
            )}
          </div>

          <div className="text-xs text-[#475569] space-y-1">
            <div>
              <span className="font-semibold text-[#14181F]">Registro objetivo:</span> {event.description}
            </div>
            <div>
              <span className="font-semibold text-[#14181F]">Causa calculada:</span> {event.causalNote}
            </div>
          </div>

          {involved.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECEEF2] text-xs">
              <span className="text-[#596270]">Envolvidos:</span>
              {involved.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    onCloseOnly();
                    onSelectCharacter(person.id);
                  }}
                  className="text-[#0F5E6B] font-semibold hover:underline"
                >
                  {person.name} (#{person.slotNumber})
                </button>
              ))}
            </div>
          )}

          {aiError && (
            <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {!aiChronicle && (
            <button
              type="button"
              onClick={handleExpandWithAI}
              disabled={loadingAI}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5E6B] hover:underline disabled:opacity-50"
            >
              {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loadingAI ? 'Gerando cronica detalhada...' : 'Expandir cronica com IA'}
            </button>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FAFAFA] border-t border-[#ECEEF2] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onDisableAutoPause}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-medium text-[#475569] hover:text-[#14181F] transition-colors whitespace-nowrap"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Desativar Auto-Pausa
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onStepDays(1)}
              className="px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              +1 Dia
            </button>
            <button
              type="button"
              onClick={() => onStepDays(30)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs font-semibold text-[#14181F] hover:border-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" />
              +1 Mes
            </button>
            <button
              type="button"
              onClick={onContinuePlay}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57] transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Continuar Play
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
