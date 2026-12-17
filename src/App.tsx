import React, { useEffect, useRef, useState } from 'react';
import { AvatarBuilderView } from './components/AvatarBuilderView';
import { CharacterDossierModal } from './components/CharacterDossierModal';
import { CharactersDirectory } from './components/CharactersDirectory';
import { CompareRealitiesView } from './components/CompareRealitiesView';
import { EventPauseModal } from './components/EventPauseModal';
import { IslandObservatoryView } from './components/IslandObservatoryView';
import { IslandStoryBookView } from './components/IslandStoryBookView';
import { NewSimulationModal } from './components/NewSimulationModal';
import { ensureChronicleInitialized } from './engine/chronicleBuilder';
import {
  advanceSimulationDays,
  advanceSimulationUntilEvent,
  applyRuleToSimulation,
  cloneSimulationForComparison,
  createInitialSimulation,
  injectPlayerAvatar,
  removeRuleFromSimulation,
} from './engine/simulationEngine';
import type {
  ActiveRule,
  ChronicleEvent,
  IslandPresetId,
  PlayerAvatarDraft,
  SimulationState,
} from './types/simulation';

type NavTab = 'observatorio' | 'historia' | 'habitantes' | 'avatar' | 'comparar';

const STORAGE_KEY = 'ilha_autonoma_sim_v2';

function loadSavedSimulation(): SimulationState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SimulationState;
      if (
        parsed &&
        Array.isArray(parsed.characters) &&
        parsed.sectors &&
        typeof parsed.day === 'number' &&
        Array.isArray(parsed.discoveries)
      ) {
        return ensureChronicleInitialized(parsed);
      }
    }
  } catch {
    // Ignora storage corrompido ou versao antiga e cria ilha nova
  }
  return createInitialSimulation({ presetId: 'equilibrada', initialCount: 100 });
}

export default function App() {
  const [sim, setSim] = useState<SimulationState>(() => loadSavedSimulation());
  const simRef = useRef<SimulationState>(sim);
  simRef.current = sim;

  const [realityB, setRealityB] = useState<SimulationState | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('observatorio');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 3 | 10>(1);
  const [autoPauseEnabled, setAutoPauseEnabled] = useState(true);
  const [pausedEvent, setPausedEvent] = useState<ChronicleEvent | null>(null);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [savedAvatarDraft, setSavedAvatarDraft] = useState<PlayerAvatarDraft | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sim));
    } catch {
      // Evita falha caso o limite do localStorage seja atingido em simulacoes muito longas
    }
  }, [sim]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = playSpeed === 10 ? 220 : playSpeed === 3 ? 420 : 780;
    const timer = window.setInterval(() => {
      const current = simRef.current;
      const alive = current.characters.some((c) => c.status === 'vivo');
      if (!alive) {
        setIsPlaying(false);
        return;
      }

      if (autoPauseEnabled) {
        const stepDays = playSpeed === 10 ? 5 : playSpeed === 3 ? 2 : 1;
        const { nextState, pausedEvent: hit } = advanceSimulationUntilEvent(current, stepDays);
        setSim(nextState);
        if (hit) {
          setIsPlaying(false);
          setPausedEvent(hit);
        }
      } else {
        const stepDays = playSpeed === 10 ? 10 : playSpeed === 3 ? 3 : 1;
        setSim(advanceSimulationDays(current, stepDays));
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, autoPauseEnabled, playSpeed]);

  function handleAdvanceDays(days: number) {
    setIsPlaying(false);
    setPausedEvent(null);
    if (days >= 30 && autoPauseEnabled) {
      const { nextState, pausedEvent: hit } = advanceSimulationUntilEvent(sim, days);
      setSim(nextState);
      if (hit) {
        setPausedEvent(hit);
      }
    } else {
      setSim((prev) => advanceSimulationDays(prev, days));
    }
  }

  function handleApplyRule(rule: Omit<ActiveRule, 'id'>) {
    setSim((prev) => applyRuleToSimulation(prev, rule));
  }

  function handleRemoveRule(ruleId: string) {
    setSim((prev) => removeRuleFromSimulation(prev, ruleId));
  }

  function handleSaveAvatar(draft: PlayerAvatarDraft) {
    setSavedAvatarDraft(draft);
    setSim((prev) => injectPlayerAvatar(prev, draft));
  }

  function handleForkReality() {
    setIsPlaying(false);
    setRealityB(cloneSimulationForComparison(sim, 'Realidade B (Experimento)'));
    setActiveTab('comparar');
  }

  function handleAdvanceBoth(days: number) {
    setSim((prev) => advanceSimulationDays(prev, days));
    setRealityB((prev) => (prev ? advanceSimulationDays(prev, days) : null));
  }

  function handleSaveChapterAI(chapterId: string, aiText: string) {
    setSim((prev) => ({
      ...prev,
      chapters: (prev.chapters ?? []).map((ch) =>
        ch.id === chapterId ? { ...ch, aiExpandedText: aiText } : ch
      ),
    }));
  }

  function handleStartNewSimulation(config: {
    presetId: IslandPresetId;
    initialCount: number;
    seed: number;
    includeAvatar: boolean;
  }) {
    setIsPlaying(false);
    setPausedEvent(null);
    setRealityB(null);
    setSelectedCharId(null);
    setSim(
      createInitialSimulation({
        presetId: config.presetId,
        initialCount: config.initialCount,
        seed: config.seed,
        playerAvatar: config.includeAvatar ? savedAvatarDraft : null,
      })
    );
    setShowNewModal(false);
    setActiveTab('observatorio');
  }

  const playerAvatar = sim.playerAvatarId
    ? sim.characters.find((c) => c.id === sim.playerAvatarId) ?? null
    : null;

  const selectedCharacter = selectedCharId
    ? sim.characters.find((c) => c.id === selectedCharId) ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] text-[#14181F]">
      {/* Barra Superior (Contrato de 3 zonas em linha unica) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E2E5E9]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('observatorio')}
            className="font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap shrink-0 text-left"
          >
            Ilha Autonoma
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                ['observatorio', 'Observatorio'],
                ['historia', `Historia (${sim.chapters?.length ?? 1})`],
                ['habitantes', `Habitantes (${sim.characters.length})`],
                ['avatar', 'Avatar #101'],
                ['comparar', 'Comparar A/B'],
              ] as Array<[NavTab, string]>
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab
                    ? 'border-[#0F5E6B] text-[#0F5E6B]'
                    : 'border-transparent text-[#596270] hover:text-[#14181F]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 rounded-lg bg-[#14181F] text-white text-xs font-semibold hover:bg-[#272E3B] transition-colors whitespace-nowrap shrink-0"
            >
              Nova Ilha
            </button>
          </div>
        </div>
      </header>

      {/* Conteudo Principal */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'observatorio' && (
          <IslandObservatoryView
            sim={sim}
            isPlaying={isPlaying}
            playSpeed={playSpeed}
            autoPauseEnabled={autoPauseEnabled}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onChangePlaySpeed={(s) => setPlaySpeed(s)}
            onToggleAutoPause={() => setAutoPauseEnabled((a) => !a)}
            onAdvanceDays={handleAdvanceDays}
            onApplyRule={handleApplyRule}
            onRemoveRule={handleRemoveRule}
            onSelectCharacter={(id) => setSelectedCharId(id)}
            onGoToAvatarBuilder={() => setActiveTab('avatar')}
            onForkToCompare={handleForkReality}
          />
        )}

        {activeTab === 'historia' && (
          <IslandStoryBookView
            sim={sim}
            onSelectCharacter={(id) => setSelectedCharId(id)}
            onSaveChapterAI={handleSaveChapterAI}
          />
        )}

        {activeTab === 'habitantes' && (
          <CharactersDirectory
            characters={sim.characters}
            tribes={sim.tribes}
            sectors={sim.sectors}
            onSelectCharacter={(id) => setSelectedCharId(id)}
          />
        )}

        {activeTab === 'avatar' && (
          <AvatarBuilderView
            existingAvatar={playerAvatar}
            allCharacters={sim.characters}
            sectors={sim.sectors}
            tribes={sim.tribes}
            onSaveAvatar={handleSaveAvatar}
            onOpenDossier={(id) => setSelectedCharId(id)}
          />
        )}

        {activeTab === 'comparar' && (
          <CompareRealitiesView
            realityA={sim}
            realityB={realityB}
            onForkReality={handleForkReality}
            onDiscardRealityB={() => setRealityB(null)}
            onAdvanceBoth={handleAdvanceBoth}
            onApplyRuleB={(rule) => setRealityB((prev) => (prev ? applyRuleToSimulation(prev, rule) : null))}
            onRemoveRuleB={(ruleId) =>
              setRealityB((prev) => (prev ? removeRuleFromSimulation(prev, ruleId) : null))
            }
          />
        )}
      </main>

      {pausedEvent && (
        <EventPauseModal
          event={pausedEvent}
          characters={sim.characters}
          onContinuePlay={() => {
            setPausedEvent(null);
            setIsPlaying(true);
          }}
          onStepDays={(days) => {
            setPausedEvent(null);
            setSim((prev) => advanceSimulationDays(prev, days));
          }}
          onDisableAutoPause={() => {
            setAutoPauseEnabled(false);
            setPausedEvent(null);
            setIsPlaying(true);
          }}
          onSelectCharacter={(id) => setSelectedCharId(id)}
          onCloseOnly={() => setPausedEvent(null)}
        />
      )}

      {selectedCharacter && (
        <CharacterDossierModal
          character={selectedCharacter}
          allCharacters={sim.characters}
          sectors={sim.sectors}
          tribes={sim.tribes}
          onClose={() => setSelectedCharId(null)}
          onSelectCharacter={(id) => setSelectedCharId(id)}
        />
      )}

      {showNewModal && (
        <NewSimulationModal
          onClose={() => setShowNewModal(false)}
          onStart={handleStartNewSimulation}
          hasAvatarDraft={Boolean(savedAvatarDraft || playerAvatar)}
        />
      )}
    </div>
  );
}
