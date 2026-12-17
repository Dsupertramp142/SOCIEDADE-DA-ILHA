import React, { useState } from 'react';
import { Check, Shuffle, UserCheck } from 'lucide-react';
import { ACTION_LABELS, classifyArchetype } from '../engine/presets';
import type {
  Character,
  PlayerAvatarDraft,
  Sector,
  SectorId,
  Tribe,
} from '../types/simulation';

type AvatarBuilderViewProps = {
  existingAvatar: Character | null;
  allCharacters: Character[];
  sectors: Record<SectorId, Sector>;
  tribes: Tribe[];
  onSaveAvatar: (draft: PlayerAvatarDraft) => void;
  onOpenDossier: (charId: string) => void;
};

const TRAIT_BUDGET = 330;
const SKILL_BUDGET = 220;

const TRAIT_META: Array<{ key: keyof PlayerAvatarDraft['traits']; label: string; hint: string }> = [
  { key: 'aggressiveness', label: 'Agressividade', hint: 'Confronto, roubo e intimidacao vs. recuo' },
  { key: 'empathy', label: 'Empatia', hint: 'Dividir comida, cuidar de doentes e cooperar' },
  { key: 'ambition', label: 'Ambicao', hint: 'Disputar lideranca e acumular recursos' },
  { key: 'courage', label: 'Coragem', hint: 'Cacar, enfrentar crises e rebelar-se' },
  { key: 'prudence', label: 'Prudencia', hint: 'Poupar suprimentos e planejar o futuro' },
  { key: 'charisma', label: 'Carisma', hint: 'Formar tribos, convencer e liderar' },
];

const SKILL_META: Array<{ key: keyof PlayerAvatarDraft['skills']; label: string }> = [
  { key: 'fishing', label: 'Pesca' },
  { key: 'foraging', label: 'Coleta e Caca' },
  { key: 'building', label: 'Construcao' },
  { key: 'medicine', label: 'Medicina' },
  { key: 'diplomacy', label: 'Diplomacia' },
];

export const AvatarBuilderView: React.FC<AvatarBuilderViewProps> = ({
  existingAvatar,
  allCharacters,
  sectors,
  tribes,
  onSaveAvatar,
  onOpenDossier,
}) => {
  const [name, setName] = useState(existingAvatar?.name ?? 'Douglas');
  const [age, setAge] = useState(existingAvatar?.age ?? 28);
  const [sex, setSex] = useState<'M' | 'F'>(existingAvatar?.sex ?? 'M');
  const [originRole, setOriginRole] = useState(existingAvatar?.originRole ?? 'Estrategista Social');
  const [sectorId, setSectorId] = useState<SectorId>(existingAvatar?.sectorId ?? 'praia');
  const [unlimitedMode, setUnlimitedMode] = useState(false);

  const [traits, setTraits] = useState<PlayerAvatarDraft['traits']>(
    existingAvatar?.traits ?? {
      aggressiveness: 40,
      empathy: 68,
      ambition: 65,
      courage: 62,
      prudence: 55,
      charisma: 65,
    }
  );

  const [skills, setSkills] = useState<PlayerAvatarDraft['skills']>(
    existingAvatar?.skills ?? {
      fishing: 45,
      foraging: 45,
      building: 45,
      medicine: 40,
      diplomacy: 60,
    }
  );

  const [savedNotice, setSavedNotice] = useState(false);

  const traitSum = Object.values(traits).reduce((acc, v) => acc + v, 0);
  const skillSum = Object.values(skills).reduce((acc, v) => acc + v, 0);
  const overTraitBudget = !unlimitedMode && traitSum > TRAIT_BUDGET;
  const overSkillBudget = !unlimitedMode && skillSum > SKILL_BUDGET;

  function randomizeBalanced() {
    const raw = [Math.random() + 0.3, Math.random() + 0.3, Math.random() + 0.3, Math.random() + 0.3, Math.random() + 0.3, Math.random() + 0.3];
    const sum = raw.reduce((a, b) => a + b, 0);
    const scaled = raw.map((r) => Math.min(95, Math.max(15, Math.round((r / sum) * TRAIT_BUDGET))));
    setTraits({
      aggressiveness: scaled[0],
      empathy: scaled[1],
      ambition: scaled[2],
      courage: scaled[3],
      prudence: scaled[4],
      charisma: scaled[5],
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (overTraitBudget || overSkillBudget) return;
    onSaveAvatar({
      name,
      age,
      sex,
      originRole,
      traits,
      skills,
      unlimitedMode,
      sectorId,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  }

  const previewArchetype = classifyArchetype(traits);
  const tribe = existingAvatar ? tribes.find((t) => t.id === existingAvatar.tribeId) : null;
  const children = existingAvatar
    ? allCharacters.filter((c) => existingAvatar.childrenIds.includes(c.id))
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Formulario do Personagem #101 */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-[#E2E5E9] rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEF2] pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#14181F]">
              Personagem #101 — Voce na Ilha
            </h1>
            <p className="text-sm text-[#596270] mt-1">
              Defina sua personalidade e habilidades. Apos entrar, o avatar #101 age por livre-arbitrio nas mesmas equacoes dos 100 naufragos.
            </p>
          </div>
          <button
            type="button"
            onClick={randomizeBalanced}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4D8DF] bg-[#FAFAFA] text-xs font-medium text-[#334155] hover:border-[#0F5E6B] hover:text-[#0F5E6B] transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Sortear Perfil
          </button>
        </div>

        {/* Identidade */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#475569]">Nome do Avatar</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#D4D8DF] px-3 py-2 text-sm text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#475569]">Profissao / Origem</span>
            <input
              type="text"
              value={originRole}
              onChange={(e) => setOriginRole(e.target.value)}
              className="w-full rounded-lg border border-[#D4D8DF] px-3 py-2 text-sm text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#475569]">Idade inicial</span>
            <input
              type="number"
              min={18}
              max={70}
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
              className="w-full rounded-lg border border-[#D4D8DF] px-3 py-2 text-sm font-mono-tabular text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#475569]">Sexo</span>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'M' | 'F')}
                className="w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-sm text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
              >
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#475569]">Setor inicial</span>
              <select
                value={sectorId}
                onChange={(e) => setSectorId(e.target.value as SectorId)}
                className="w-full rounded-lg border border-[#D4D8DF] bg-white px-3 py-2 text-sm text-[#14181F] focus:outline-none focus:border-[#0F5E6B]"
              >
                {Object.values(sectors).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Modo Sem Limites */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9]">
          <div>
            <div className="text-xs font-semibold text-[#14181F]">Modo Sem Limites</div>
            <div className="text-[11px] text-[#596270]">
              Permite distribuir ate 100 em todos os atributos sem teto de pontos.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUnlimitedMode((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              unlimitedMode
                ? 'bg-[#0F5E6B] text-white'
                : 'bg-white border border-[#D4D8DF] text-[#475569]'
            }`}
          >
            {unlimitedMode ? 'Ativado' : 'Desativado'}
          </button>
        </div>

        {/* Tracos de personalidade */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#14181F]">
              Tracos de Personalidade · Arquetipo resultante: <span className="text-[#0F5E6B]">{previewArchetype}</span>
            </h2>
            <span
              className={`text-xs font-mono-tabular font-semibold ${
                overTraitBudget ? 'text-[#DC2626]' : 'text-[#475569]'
              }`}
            >
              {traitSum} / {unlimitedMode ? 'Sem limite' : TRAIT_BUDGET} pts
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TRAIT_META.map(({ key, label, hint }) => (
              <label key={key} className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#14181F]">{label}</span>
                  <span className="font-mono-tabular font-semibold text-[#0F5E6B]">{traits[key]}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={traits[key]}
                  onChange={(e) => setTraits({ ...traits, [key]: Number(e.target.value) })}
                  className="w-full accent-[#0F5E6B]"
                />
                <span className="block text-[11px] text-[#6B7280]">{hint}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Habilidades */}
        <div className="space-y-3 pt-4 border-t border-[#ECEEF2]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#14181F]">Habilidades Iniciais</h2>
            <span
              className={`text-xs font-mono-tabular font-semibold ${
                overSkillBudget ? 'text-[#DC2626]' : 'text-[#475569]'
              }`}
            >
              {skillSum} / {unlimitedMode ? 'Sem limite' : SKILL_BUDGET} pts
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SKILL_META.map(({ key, label }) => (
              <label key={key} className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#14181F]">{label}</span>
                  <span className="font-mono-tabular font-semibold text-[#3B4F7A]">{skills[key]}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={skills[key]}
                  onChange={(e) => setSkills({ ...skills, [key]: Number(e.target.value) })}
                  className="w-full accent-[#3B4F7A]"
                />
              </label>
            ))}
          </div>
        </div>

        {(overTraitBudget || overSkillBudget) && (
          <p className="text-xs text-[#DC2626] font-medium">
            Reduza a pontuacao para dentro do limite equilibrado ou ative o Modo Sem Limites.
          </p>
        )}

        <div className="flex items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            disabled={overTraitBudget || overSkillBudget}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5E6B] text-white text-sm font-semibold hover:bg-[#0C4C57] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4" />
            {existingAvatar ? 'Atualizar Avatar #101 na Ilha' : 'Adicionar Avatar #101 a Ilha'}
          </button>

          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5E6B]">
              <Check className="w-4 h-4" />
              Avatar #101 sincronizado com a simulacao
            </span>
          )}
        </div>
      </form>

      {/* Painel de Acompanhamento ao Vivo do #101 */}
      <aside className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#ECEEF2] pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#14181F]">
              Desenvolvimento do #101
            </h2>
            <p className="text-xs text-[#596270]">Trajetoria na ilha e linhagem geracional</p>
          </div>
          {existingAvatar && (
            <button
              type="button"
              onClick={() => onOpenDossier(existingAvatar.id)}
              className="px-3 py-1.5 rounded-lg border border-[#D4D8DF] text-xs font-medium text-[#14181F] hover:border-[#0F5E6B] hover:text-[#0F5E6B] transition-colors whitespace-nowrap"
            >
              Ver Dossie Completo
            </button>
          )}
        </div>

        {!existingAvatar ? (
          <div className="text-sm text-[#596270] leading-relaxed py-6">
            Seu personagem #101 ainda nao entrou na ilha. Ajuste seus atributos ao lado e clique em{' '}
            <strong className="text-[#14181F]">Adicionar Avatar #101 a Ilha</strong> para entrar como um novo habitante autonomo.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-base font-semibold text-[#14181F]">{existingAvatar.name}</div>
                <div className="text-xs text-[#596270]">
                  {existingAvatar.age} anos · {existingAvatar.archetype} ·{' '}
                  {tribe ? tribe.name : 'Sem tribo'} · {sectors[existingAvatar.sectorId]?.name}
                </div>
              </div>
              <span
                className={`text-xs font-semibold ${
                  existingAvatar.status === 'vivo' ? 'text-[#0F5E6B]' : 'text-[#B91C1C]'
                }`}
              >
                {existingAvatar.status === 'vivo' ? 'Vivo' : existingAvatar.status === 'exilado' ? 'Exilado' : 'Falecido'}
              </span>
            </div>

            {existingAvatar.causeOfDeath && (
              <div className="rounded-lg bg-[#FEF2F2] border border-[#DC2626]/20 p-3 text-xs text-[#991B1B]">
                Ano {existingAvatar.deathYear}: {existingAvatar.causeOfDeath}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center border border-[#ECEEF2] rounded-lg p-3 bg-[#FAFAFA] font-mono-tabular">
              <div>
                <div className="text-[11px] text-[#6B7280]">Saude</div>
                <div className="text-sm font-semibold text-[#14181F]">{Math.round(existingAvatar.needs.health)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Fome</div>
                <div className="text-sm font-semibold text-[#14181F]">{Math.round(existingAvatar.needs.hunger)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Comida</div>
                <div className="text-sm font-semibold text-[#14181F]">{existingAvatar.foodStock}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Abrigo</div>
                <div className="text-sm font-semibold text-[#14181F]">{existingAvatar.shelterLevel}/3</div>
              </div>
            </div>

            <div className="text-xs text-[#475569] leading-relaxed">
              <span className="font-semibold text-[#14181F]">Acao mais recente ({ACTION_LABELS[existingAvatar.lastAction]}):</span>{' '}
              {existingAvatar.lastActionReason}
            </div>

            {/* Descendentes */}
            <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
              <div className="text-xs font-semibold text-[#14181F]">
                Linhagem (#101 · {children.length} filhos)
              </div>
              {children.length === 0 ? (
                <p className="text-xs text-[#6B7280]">Ainda nao gerou descendentes na ilha.</p>
              ) : (
                <div className="space-y-1.5">
                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => onOpenDossier(child.id)}
                      className="w-full flex items-center justify-between text-left px-3 py-2 rounded-lg border border-[#ECEEF2] hover:border-[#0F5E6B] text-xs transition-colors"
                    >
                      <span className="font-medium text-[#14181F]">
                        {child.name} ({child.age}a · {child.archetype})
                      </span>
                      <span className="font-mono-tabular text-[#596270]">
                        {child.status === 'vivo' ? 'Vivo' : 'Falecido'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Relatorios individuais recentes do #101 */}
            <div className="pt-3 border-t border-[#ECEEF2] space-y-2">
              <div className="text-xs font-semibold text-[#14181F]">
                Relatorios Recentes de Ciclo
              </div>
              {existingAvatar.cycleReports.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  Avance 1 ano no Observatorio para ler seu primeiro relatorio individual de ciclo.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {existingAvatar.cycleReports.slice(0, 4).map((rep) => (
                    <div key={rep.year} className="rounded-lg bg-[#FAFAFA] border border-[#ECEEF2] p-3 space-y-1 text-xs">
                      <div className="font-mono-tabular font-semibold text-[#14181F]">
                        Ano {rep.year} · {rep.ageAtYear} anos
                      </div>
                      <p className="text-[#334155]">{rep.conditionSummary}</p>
                      <p className="text-[#596270]">{rep.criticalDecision}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
