import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ACTION_LABELS } from '../engine/presets';
import type { Character, Sector, SectorId, Tribe } from '../types/simulation';

type CharacterDossierModalProps = {
  character: Character;
  allCharacters: Character[];
  sectors: Record<SectorId, Sector>;
  tribes: Tribe[];
  onClose: () => void;
  onSelectCharacter: (charId: string) => void;
};

const TRAIT_LABELS: Array<{ key: keyof Character['traits']; label: string }> = [
  { key: 'aggressiveness', label: 'Agressividade' },
  { key: 'empathy', label: 'Empatia' },
  { key: 'ambition', label: 'Ambicao' },
  { key: 'courage', label: 'Coragem' },
  { key: 'prudence', label: 'Prudencia' },
  { key: 'charisma', label: 'Carisma' },
];

const SKILL_LABELS: Array<{ key: keyof Character['skills']; label: string }> = [
  { key: 'fishing', label: 'Pesca' },
  { key: 'foraging', label: 'Coleta e Caca' },
  { key: 'building', label: 'Construcao' },
  { key: 'medicine', label: 'Medicina' },
  { key: 'diplomacy', label: 'Diplomacia' },
];

export const CharacterDossierModal: React.FC<CharacterDossierModalProps> = ({
  character,
  allCharacters,
  sectors,
  tribes,
  onClose,
  onSelectCharacter,
}) => {
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');

  const tribe = tribes.find((t) => t.id === character.tribeId);
  const spouse = character.spouseId ? allCharacters.find((c) => c.id === character.spouseId) : null;
  const parents = character.parentIds
    ? character.parentIds
        .map((pid) => allCharacters.find((c) => c.id === pid))
        .filter((x): x is Character => Boolean(x))
    : [];
  const children = character.childrenIds
    .map((cid) => allCharacters.find((c) => c.id === cid))
    .filter((x): x is Character => Boolean(x));

  const topRelations = Object.values(character.relationships)
    .map((rel) => ({
      rel,
      person: allCharacters.find((c) => c.id === rel.targetId),
    }))
    .filter((item): item is { rel: typeof item.rel; person: Character } => Boolean(item.person))
    .sort((a, b) => Math.abs(b.rel.trust) + b.rel.grudge - (Math.abs(a.rel.trust) + a.rel.grudge))
    .slice(0, 6);

  const visibleReports =
    selectedYear === 'all'
      ? character.cycleReports
      : character.cycleReports.filter((r) => r.year === selectedYear);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14181F]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecalho da ficha */}
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEEF2] pb-4">
          <div>
            <div className="text-xs text-[#596270] font-mono-tabular">
              #{character.slotNumber}
              {character.isPlayerAvatar ? ' · Seu Avatar' : ''} · Geracao {character.generation} ·{' '}
              {character.status === 'vivo'
                ? 'Vivo'
                : character.status === 'exilado'
                ? `Exilado (Ano ${character.deathYear})`
                : `Falecido (Ano ${character.deathYear})`}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#14181F] mt-1">
              {character.name}
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              {character.age} anos · {character.originRole} · {character.archetype} ·{' '}
              {tribe ? tribe.name : 'Sem tribo'} · {sectors[character.sectorId]?.name}
            </p>
            {character.causeOfDeath && (
              <p className="text-xs text-[#B91C1C] mt-1.5 font-medium">
                Desfecho: {character.causeOfDeath}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha"
            className="p-2 rounded-lg text-[#596270] hover:text-[#14181F] hover:bg-[#F3F4F6] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Estado atual, Personalidade e Habilidades */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#14181F]">Personalidade (DNA)</h3>
            <div className="space-y-2">
              {TRAIT_LABELS.map(({ key, label }) => {
                const val = Math.round(character.traits[key]);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#475569]">{label}</span>
                      <span className="font-mono-tabular font-medium text-[#14181F]">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#ECEEF2] overflow-hidden">
                      <div
                        className="h-full bg-[#0F5E6B]"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#14181F]">Habilidades</h3>
            <div className="space-y-2">
              {SKILL_LABELS.map(({ key, label }) => {
                const val = Math.round(character.skills[key]);
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#475569]">{label}</span>
                      <span className="font-mono-tabular font-medium text-[#14181F]">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#ECEEF2] overflow-hidden">
                      <div
                        className="h-full bg-[#3B4F7A]"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#14181F]">Estado e Recursos</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA]">
              <div className="text-[#596270]">Saude</div>
              <div className="text-right font-mono-tabular font-semibold">{Math.round(character.needs.health)}/100</div>
              <div className="text-[#596270]">Fome</div>
              <div className="text-right font-mono-tabular font-semibold">{Math.round(character.needs.hunger)}/100</div>
              <div className="text-[#596270]">Sede</div>
              <div className="text-right font-mono-tabular font-semibold">{Math.round(character.needs.thirst)}/100</div>
              <div className="text-[#596270]">Reserva Comida</div>
              <div className="text-right font-mono-tabular font-semibold">{character.foodStock} un.</div>
              <div className="text-[#596270]">Abrigo</div>
              <div className="text-right font-mono-tabular font-semibold">Nivel {character.shelterLevel}/3</div>
              <div className="text-[#596270]">Condicao</div>
              <div className="text-right font-medium">
                {character.infectedWith ? character.infectedWith : 'Sem doenca'}
              </div>
            </div>
            <div className="text-xs text-[#475569] leading-relaxed">
              <span className="font-semibold text-[#14181F]">Ultima acao ({ACTION_LABELS[character.lastAction]}):</span>{' '}
              {character.lastActionReason}
            </div>
          </div>
        </div>

        {/* Familia e Vinculos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#ECEEF2]">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#14181F]">Genealogia e Familia</h3>
            <div className="text-xs text-[#475569] space-y-1.5">
              <div>
                <span className="text-[#6B7280]">Pais:</span>{' '}
                {parents.length === 0 ? (
                  'Naufrago original (Geracao 1)'
                ) : (
                  parents.map((p, idx) => (
                    <React.Fragment key={p.id}>
                      {idx > 0 && ' e '}
                      <button
                        type="button"
                        onClick={() => onSelectCharacter(p.id)}
                        className="text-[#0F5E6B] hover:underline font-medium"
                      >
                        {p.name}
                      </button>
                    </React.Fragment>
                  ))
                )}
              </div>
              <div>
                <span className="text-[#6B7280]">Conjuge:</span>{' '}
                {spouse ? (
                  <button
                    type="button"
                    onClick={() => onSelectCharacter(spouse.id)}
                    className="text-[#0F5E6B] hover:underline font-medium"
                  >
                    {spouse.name}
                  </button>
                ) : (
                  'Nenhum vinculo conjugal'
                )}
              </div>
              <div>
                <span className="text-[#6B7280]">Filhos ({children.length}):</span>{' '}
                {children.length === 0
                  ? 'Nenhum descendente'
                  : children.map((c, idx) => (
                      <React.Fragment key={c.id}>
                        {idx > 0 && ', '}
                        <button
                          type="button"
                          onClick={() => onSelectCharacter(c.id)}
                          className="text-[#0F5E6B] hover:underline font-medium"
                        >
                          {c.name} ({c.age}a)
                        </button>
                      </React.Fragment>
                    ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#14181F]">Relacionamentos Principais</h3>
            {topRelations.length === 0 ? (
              <p className="text-xs text-[#6B7280]">Ainda nao construiu vinculos fortes com outros habitantes.</p>
            ) : (
              <div className="space-y-1">
                {topRelations.map(({ rel, person }) => (
                  <div key={person.id} className="flex items-center justify-between text-xs py-1 border-b border-[#F3F4F6] last:border-0">
                    <button
                      type="button"
                      onClick={() => onSelectCharacter(person.id)}
                      className="text-[#14181F] hover:text-[#0F5E6B] font-medium truncate"
                    >
                      {person.name}
                    </button>
                    <span className="font-mono-tabular text-[#596270] shrink-0">
                      Confianca {rel.trust > 0 ? `+${Math.round(rel.trust)}` : Math.round(rel.trust)} · Rancor {Math.round(rel.grudge)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Relatorio Individual por Ciclo */}
        <div className="pt-4 border-t border-[#ECEEF2] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#14181F]">
                Relatorio Individual por Ciclo
              </h3>
              <p className="text-xs text-[#596270]">
                Historico ano a ano das rotinas, estado fisico e decisoes criticas deste habitante.
              </p>
            </div>
            {character.cycleReports.length > 0 && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="rounded-lg border border-[#D4D8DF] bg-white px-3 py-1.5 text-xs font-medium text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
              >
                <option value="all">Todos os anos ({character.cycleReports.length})</option>
                {character.cycleReports.map((r) => (
                  <option key={r.year} value={r.year}>
                    Ano {r.year}
                  </option>
                ))}
              </select>
            )}
          </div>

          {visibleReports.length === 0 ? (
            <div className="rounded-lg border border-[#ECEEF2] bg-[#FAFAFA] p-4 text-xs text-[#596270]">
              Avance pelo menos 1 ano completo para gerar o primeiro relatorio individual de ciclo de {character.name}.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReports.map((rep) => (
                <div key={rep.year} className="rounded-lg border border-[#E2E5E9] bg-[#FAFAFA] p-4 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#14181F] font-mono-tabular">
                      Ano {rep.year} · {rep.ageAtYear} anos
                    </div>
                    <div className="text-xs text-[#596270]">
                      {sectors[rep.sectorId]?.name} · {rep.tribeName ?? 'Independente'} · Saude {rep.healthEnd}/100 · Reserva {rep.foodStockEnd}
                    </div>
                  </div>
                  <p className="text-xs text-[#334155] leading-relaxed">{rep.conditionSummary}</p>
                  {rep.topRoutines.length > 0 && (
                    <div className="text-xs text-[#475569]">
                      <span className="font-semibold text-[#14181F]">Rotina do ciclo:</span>{' '}
                      {rep.topRoutines.map((rt) => `${rt.label} (${rt.percentage}%)`).join(' · ')}
                    </div>
                  )}
                  <div className="text-xs text-[#475569]">
                    <span className="font-semibold text-[#14181F]">Decisao determinante:</span>{' '}
                    {rep.criticalDecision}
                  </div>
                  {rep.highlights.length > 0 && (
                    <ul className="text-xs text-[#0F5E6B] space-y-0.5 pt-1">
                      {rep.highlights.map((hl, i) => (
                        <li key={i}>• {hl}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
