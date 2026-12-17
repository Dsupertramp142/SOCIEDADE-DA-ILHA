import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ISLAND_PRESETS } from '../engine/presets';
import type { IslandPresetId } from '../types/simulation';

type NewSimulationModalProps = {
  onClose: () => void;
  onStart: (config: { presetId: IslandPresetId; initialCount: number; seed: number; includeAvatar: boolean }) => void;
  hasAvatarDraft: boolean;
};

export const NewSimulationModal: React.FC<NewSimulationModalProps> = ({
  onClose,
  onStart,
  hasAvatarDraft,
}) => {
  const [presetId, setPresetId] = useState<IslandPresetId>('equilibrada');
  const [initialCount, setInitialCount] = useState(100);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 900000 + 100000));
  const [includeAvatar, setIncludeAvatar] = useState(hasAvatarDraft);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14181F]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-xl max-w-lg w-full p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEEF2] pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#14181F]">
              Iniciar Nova Realidade
            </h2>
            <p className="text-xs text-[#596270] mt-0.5">
              Escolha as condicoes iniciais da ilha e a populacao de naufragos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#596270] hover:text-[#14181F] hover:bg-[#F3F4F6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold text-[#14181F]">Condicao da Ilha</div>
          <div className="grid grid-cols-1 gap-2">
            {(Object.keys(ISLAND_PRESETS) as IslandPresetId[]).map((key) => {
              const p = ISLAND_PRESETS[key];
              const active = presetId === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPresetId(key)}
                  className={`text-left rounded-lg border p-3 transition-colors ${
                    active
                      ? 'border-[#0F5E6B] bg-[#F0F7F8]'
                      : 'border-[#E2E5E9] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#14181F]">{p.name}</div>
                  <div className="text-[11px] text-[#596270] mt-0.5">{p.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Naufragos iniciais (50–100)</span>
            <input
              type="number"
              min={20}
              max={100}
              value={initialCount}
              onChange={(e) => setInitialCount(Math.min(100, Math.max(20, Number(e.target.value))))}
              className="w-full rounded-lg border border-[#D4D8DF] px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-[#0F5E6B]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Semente (Seed)</span>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-full rounded-lg border border-[#D4D8DF] px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-[#0F5E6B]"
            />
          </label>
        </div>

        {hasAvatarDraft && (
          <label className="flex items-center gap-2.5 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={includeAvatar}
              onChange={(e) => setIncludeAvatar(e.target.checked)}
              className="rounded accent-[#0F5E6B]"
            />
            <span>Manter meu Avatar #101 nesta nova simulacao</span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[#ECEEF2]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D4D8DF] text-xs font-medium text-[#475569] hover:text-[#14181F]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onStart({ presetId, initialCount, seed, includeAvatar })}
            className="px-4 py-2 rounded-lg bg-[#0F5E6B] text-white text-xs font-semibold hover:bg-[#0C4C57]"
          >
            Criar Realidade
          </button>
        </div>
      </div>
    </div>
  );
};
