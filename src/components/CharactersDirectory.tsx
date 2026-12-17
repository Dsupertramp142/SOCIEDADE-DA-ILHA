import React, { useMemo, useState } from 'react';
import { Search, User } from 'lucide-react';
import type { Character, Sector, SectorId, Tribe } from '../types/simulation';

type FilterMode = 'todos' | 'vivos' | 'mortos' | 'nascidos' | 'lideres' | 'avatar';
type SortMode = 'slot' | 'food' | 'health' | 'age' | 'aggressiveness' | 'empathy' | 'charisma';

type CharactersDirectoryProps = {
  characters: Character[];
  tribes: Tribe[];
  sectors: Record<SectorId, Sector>;
  onSelectCharacter: (charId: string) => void;
};

export const CharactersDirectory: React.FC<CharactersDirectoryProps> = ({
  characters,
  tribes,
  sectors,
  onSelectCharacter,
}) => {
  const [filter, setFilter] = useState<FilterMode>('todos');
  const [sortBy, setSortBy] = useState<SortMode>('slot');
  const [search, setSearch] = useState('');

  const leaderIds = useMemo(
    () => new Set(tribes.map((t) => t.leaderId).filter((id): id is string => Boolean(id))),
    [tribes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return characters
      .filter((c) => {
        if (filter === 'vivos' && c.status !== 'vivo') return false;
        if (filter === 'mortos' && c.status === 'vivo') return false;
        if (filter === 'nascidos' && c.generation < 2) return false;
        if (filter === 'lideres' && !leaderIds.has(c.id)) return false;
        if (filter === 'avatar' && !c.isPlayerAvatar) return false;
        if (q) {
          const hay = `${c.name} ${c.originRole} ${c.archetype} #${c.slotNumber}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPlayerAvatar && !b.isPlayerAvatar && filter === 'todos' && sortBy === 'slot') return -1;
        if (b.isPlayerAvatar && !a.isPlayerAvatar && filter === 'todos' && sortBy === 'slot') return 1;
        switch (sortBy) {
          case 'food':
            return b.foodStock - a.foodStock;
          case 'health':
            return b.needs.health - a.needs.health;
          case 'age':
            return b.age - a.age;
          case 'aggressiveness':
            return b.traits.aggressiveness - a.traits.aggressiveness;
          case 'empathy':
            return b.traits.empathy - a.traits.empathy;
          case 'charisma':
            return b.traits.charisma - a.traits.charisma;
          default:
            return a.slotNumber - b.slotNumber;
        }
      });
  }, [characters, filter, sortBy, search, leaderIds]);

  const aliveCount = characters.filter((c) => c.status === 'vivo').length;
  const deadOrExiled = characters.length - aliveCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#14181F]">
            Habitantes da Ilha ({characters.length})
          </h1>
          <p className="text-sm text-[#596270] mt-1">
            {aliveCount} vivos · {deadOrExiled} mortos ou exilados · Clique em qualquer card para abrir a ficha completa e o relatorio individual de cada ciclo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, profissao ou #..."
              className="pl-9 pr-3 py-2 rounded-lg border border-[#D4D8DF] bg-white text-xs text-[#14181F] placeholder:text-[#848E9C] focus:outline-none focus:border-[#0F5E6B] w-60"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-xs font-medium text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
          >
            <option value="slot">Ordenar: Numero (#)</option>
            <option value="food">Maior reserva de comida</option>
            <option value="health">Maior saude</option>
            <option value="age">Maior idade</option>
            <option value="charisma">Maior carisma</option>
            <option value="empathy">Maior empatia</option>
            <option value="aggressiveness">Maior agressividade</option>
          </select>
        </div>
      </div>

      {/* Filtros segmentados */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
        {(
          [
            ['todos', `Todos (${characters.length})`],
            ['vivos', `Vivos (${aliveCount})`],
            ['mortos', `Mortos/Exilados (${deadOrExiled})`],
            ['nascidos', 'Nascidos na Ilha'],
            ['lideres', 'Lideres'],
            ['avatar', 'Meu Avatar #101'],
          ] as Array<[FilterMode, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === key
                ? 'bg-white text-[#14181F] shadow-xs'
                : 'text-[#596270] hover:text-[#14181F]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E5E9] rounded-xl p-8 text-center text-sm text-[#596270]">
          Nenhum habitante encontrado com esse filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((char) => {
            const tribe = tribes.find((t) => t.id === char.tribeId);
            const isLeader = leaderIds.has(char.id);
            const latestReport = char.cycleReports[0];

            return (
              <button
                key={char.id}
                type="button"
                onClick={() => onSelectCharacter(char.id)}
                className={`text-left bg-white border rounded-xl p-4 transition-colors hover:border-[#0F5E6B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E6B] space-y-3 ${
                  char.isPlayerAvatar
                    ? 'border-[#0F5E6B] bg-[#F4FAFB]'
                    : char.status !== 'vivo'
                    ? 'border-[#E2E5E9] opacity-75'
                    : 'border-[#E2E5E9]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#596270] font-mono-tabular">
                    <span className="truncate">
                      #{char.slotNumber}
                      {char.isPlayerAvatar ? ' · Voce' : ''}
                      {isLeader ? ' · Lider' : ''}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        char.status === 'vivo'
                          ? 'text-[#0F5E6B]'
                          : char.status === 'exilado'
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      {char.status === 'vivo' ? 'Vivo' : char.status === 'exilado' ? 'Exilado' : 'Falecido'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 mt-1">
                    {char.isPlayerAvatar && <User className="w-4 h-4 text-[#0F5E6B] shrink-0" />}
                    <h3 className="text-sm font-semibold text-[#14181F] truncate">{char.name}</h3>
                  </div>

                  <div className="text-xs text-[#596270] truncate mt-0.5">
                    {char.age}a · {char.archetype} · {tribe ? tribe.name : 'Sem tribo'}
                  </div>
                </div>

                {/* Resumo de Tracos */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F1F3F5] text-[11px] font-mono-tabular">
                  <div>
                    <div className="text-[#6B7280]">Agr</div>
                    <div className="font-semibold text-[#14181F]">{Math.round(char.traits.aggressiveness)}</div>
                  </div>
                  <div>
                    <div className="text-[#6B7280]">Emp</div>
                    <div className="font-semibold text-[#14181F]">{Math.round(char.traits.empathy)}</div>
                  </div>
                  <div>
                    <div className="text-[#6B7280]">Car</div>
                    <div className="font-semibold text-[#14181F]">{Math.round(char.traits.charisma)}</div>
                  </div>
                </div>

                {/* Estado rapido e ultimo resumo */}
                <div className="pt-2 border-t border-[#F1F3F5] space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono-tabular text-[#475569]">
                    <span>Saude {Math.round(char.needs.health)}</span>
                    <span>Comida {char.foodStock}</span>
                    <span>{sectors[char.sectorId]?.name.split(' ')[0]}</span>
                  </div>
                  <p className="text-[11px] text-[#596270] line-clamp-2 leading-snug">
                    {latestReport
                      ? `Ano ${latestReport.year}: ${latestReport.conditionSummary}`
                      : char.lastActionReason}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
