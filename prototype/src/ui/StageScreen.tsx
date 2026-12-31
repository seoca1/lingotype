import { useState, useCallback, useRef, useEffect } from 'react';
import type { RefObject } from 'react';
import type { GameState } from '../state/gameReducer.js';
import type { DifficultyPreference, StageConfig, Target } from '../types.js';
import { getAudioManager } from '../audio/AudioManager.js';
import { EnemyTooltip } from './EnemyTooltip.js';
import { getNativeLanguage } from '../data/nativeLanguage.js';
import { t } from '../data/uiTranslations.js';
import { loadOptions, saveOptions } from '../state/optionsStorage.js';
import { getCurrentCharacter } from '../character/CharacterSelector.js';
import {
  ABILITY_LABEL,
  ABILITY_USES,
  abilityForCharacter,
  nextCharFor,
} from '../data/characterAbilities.js';

interface StageScreenProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  state: GameState;
  stage: StageConfig | null;
  languageLabel: string;
  canvasWidth?: number;
  canvasHeight?: number;
  /** Called when the user clicks on the canvas — receives canvas-relative (x, y) */
  onCanvasClick?: (x: number, y: number) => void;
  /** Called when the user clicks the Back to Menu button */
  onBackToMenu?: () => void;
  /** Caps Lock detected during Korean jamo input — triggers an aria-live
      announcement for SR users (the canvas overlay is invisible to SR). */
  capsLockWarning?: boolean;
  /** Called once when the current word's time limit runs out. */
  onWordTimeout?: () => void;
  /** 현재 입력해야 할 글자(자모 단위 언어는 자모). 힌트 버튼이 쓴다. */
  getExpectedChar?: () => string;
}

/**
 * 단어 하나에 주어진 시간. 긴 단어일수록 조금 더 준다.
 * 너무 짧으면 불가능하고 너무 길면 긴장이 사라져서 5~15초로 자른다.
 */
export function wordTimeLimitMs(
  target: Target | null | undefined,
  difficulty: DifficultyPreference = 'normal'
): number {
  if (!target) return 0;
  const romaji = target.acceptedInputs?.[0] ?? '';
  const len = Math.max(target.text.length, romaji.length, 1);
  const base = Math.min(15, Math.max(5, 4 + len * 0.8));
  // 느린 학습자를 벌하지 않도록 난이도 설정이 시간을 늘리고 줄인다.
  const scale = difficulty === 'easy' ? 1.6 : difficulty === 'hard' ? 0.75 : 1;
  return Math.round(base * scale * 1000);
}

export function StageScreen({
  canvasRef,
  state,
  stage,
  languageLabel,
  canvasWidth = 1024,
  canvasHeight = 880,
  onCanvasClick,
  onBackToMenu,
  capsLockWarning = false,
  onWordTimeout,
  getExpectedChar,
}: StageScreenProps) {
  const audio = getAudioManager();
  const [volume, setVolume] = useState(audio.getVolume());
  // 저장된 설정을 먼저 따른다. 오디오 매니저의 현재 값만 보면, 새로고침 뒤
  // 스테이지에서 저장해 둔 음소거가 풀린 것처럼 보인다.
  const [soundEnabled, setSoundEnabled] = useState(() => loadOptions().sound);

  useEffect(() => {
    audio.setEnabled(soundEnabled);
    // 스테이지가 열릴 때 저장된 설정을 오디오 매니저에 한 번 반영한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phase B-3: hover tooltip state
  const [hoveredTarget, setHoveredTarget] = useState<{
    target: Target;
    mouseX: number;
    mouseY: number;
  } | null>(null);
  const hideTooltipTimeoutRef = useRef<number | null>(null);

  // ---- 단어별 제한 시간 (실패 비용) ----
  const [difficulty] = useState<DifficultyPreference>(() => loadOptions().difficulty);
  const timeLimit = wordTimeLimitMs(state.currentEnemy?.target, difficulty);
  const [remainingMs, setRemainingMs] = useState(timeLimit);
  const timeoutFiredRef = useRef<string | null>(null);
  const onWordTimeoutRef = useRef(onWordTimeout);
  onWordTimeoutRef.current = onWordTimeout;

  useEffect(() => {
    if (!timeLimit || !state.currentEnemy) return;
    const enemyId = state.currentEnemy.id;
    const startedAt = Date.now();
    timeoutFiredRef.current = null;
    setRemainingMs(timeLimit);
    const id = window.setInterval(() => {
      const left = timeLimit - (Date.now() - startedAt);
      setRemainingMs(Math.max(0, left));
      if (left <= 0 && timeoutFiredRef.current !== enemyId) {
        timeoutFiredRef.current = enemyId;
        window.clearInterval(id);
        onWordTimeoutRef.current?.();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [state.currentEnemy?.id, timeLimit]);

  const remainingPct = timeLimit > 0 ? (remainingMs / timeLimit) * 100 : 0;

  // ---- 캐릭터 능력 (지금은 힌트형만) ----
  const ability = abilityForCharacter(getCurrentCharacter());
  const maxAbilityUses = ABILITY_USES[ability];
  // 아직 구현하지 않은 능력(부활·콤보)은 버튼을 띄우지 않는다.
  // 사용 횟수만 보고 띄우면 "부활 1" 버튼이 힌트 로직을 실행하게 된다.
  const abilityReady = ability === 'hint';
  const [abilityUses, setAbilityUses] = useState(maxAbilityUses);
  const [hintChar, setHintChar] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  // 사용 횟수는 스테이지 단위다. 단어가 바뀌어도 충전되지 않는다.
  useEffect(() => {
    setAbilityUses(maxAbilityUses);
  }, [state.currentStage?.id, maxAbilityUses]);

  // 힌트 문구는 단어 단위다. 다음 단어로 넘어가면 이전 힌트를 지운다.
  useEffect(() => {
    setHintChar(null);
  }, [state.currentEnemy?.id]);

  // 입력이 진행되면 힌트는 이미 틀린 안내가 된다. 한 글자라도 넣으면 지운다.
  useEffect(() => {
    setHintChar(null);
  }, [state.buffer]);

  useEffect(
    () => () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    },
    []
  );

  const useHint = () => {
    if (abilityUses <= 0) return;
    const next = getExpectedChar?.() || nextCharFor(state.currentEnemy?.target, state.buffer);
    if (!next) return;
    setAbilityUses((n) => n - 1);
    setHintChar(next);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintChar(null), 2500);
    // 버튼 클릭으로 포커스가 옮겨가면 타이핑이 끊긴다. 숨은 입력으로 되돌린다.
    const input = document.querySelector<HTMLInputElement>('input[aria-label$="typing input"]');
    input?.focus();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    audio.setVolume(newVolume);
  };

  const toggleSound = () => {
    const newEnabled = !soundEnabled;
    setSoundEnabled(newEnabled);
    audio.setEnabled(newEnabled);
    // 옵션 화면과 같은 값을 쓰도록 저장한다. 예전에는 스테이지 토글이 저장되지 않아
    // 다음 판에서 소리가 다시 켜졌다.
    saveOptions({ ...loadOptions(), sound: newEnabled });
  };

  /**
   * Convert a click event on the canvas to canvas-relative coordinates.
   */
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onCanvasClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    onCanvasClick(x, y);
  };

  /**
   * Phase B-3: hover handler — show tooltip if mouse is over the current enemy.
   *
   * The enemy is drawn at the canvas center horizontally, around y=290.
   * We approximate the hit region as a box around the enemy text.
   */
  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current || !state.currentEnemy) {
        if (hoveredTarget) setHoveredTarget(null);
        return;
      }

      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = canvasRef.current.width / rect.width;
      const scaleY = canvasRef.current.height / rect.height;
      const canvasX = (e.clientX - rect.left) * scaleX;
      const canvasY = (e.clientY - rect.top) * scaleY;

      // Enemy is drawn centered at (cx, cy=290) with text spanning ~150-300 height
      // We use a generous hit box (320x150 around center)
      const enemyCx = canvasWidth / 2;
      const enemyCy = 290;
      const hitHalfW = 320;
      const hitHalfH = 100;

      const inEnemy =
        canvasX > enemyCx - hitHalfW &&
        canvasX < enemyCx + hitHalfW &&
        canvasY > enemyCy - hitHalfH &&
        canvasY < enemyCy + hitHalfH;

      // Clear any pending hide
      if (hideTooltipTimeoutRef.current !== null) {
        window.clearTimeout(hideTooltipTimeoutRef.current);
        hideTooltipTimeoutRef.current = null;
      }

      if (inEnemy) {
        setHoveredTarget({
          target: state.currentEnemy.target,
          mouseX: e.clientX,
          mouseY: e.clientY,
        });
      } else if (hoveredTarget) {
        // Debounce hiding to allow mouse to move between canvas and tooltip
        hideTooltipTimeoutRef.current = window.setTimeout(() => {
          setHoveredTarget(null);
        }, 200);
      }
    },
    [canvasRef, canvasWidth, state.currentEnemy, hoveredTarget]
  );

  const handleCanvasMouseLeave = useCallback(() => {
    if (hideTooltipTimeoutRef.current !== null) {
      window.clearTimeout(hideTooltipTimeoutRef.current);
    }
    hideTooltipTimeoutRef.current = window.setTimeout(() => {
      setHoveredTarget(null);
    }, 200);
  }, []);

  const playTts = useCallback((text: string, lang: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  }, []);

  const canvasAriaLabel = state.currentEnemy
    ? (() => {
        const target = state.currentEnemy.target;
        const meaning = target.meaning ? `, meaning ${target.meaning}` : '';
        const category = target.category ? `, category ${target.category}` : '';
        return `Game canvas. Type ${target.text} in ${languageLabel}${meaning}${category}. Typed so far: ${state.buffer || 'nothing'}.`;
      })()
    : `Game canvas for ${languageLabel}. ${stage?.name ?? 'Stage ready.'}`;

  return (
    <div className="stage-screen">
      <div
        className="caps-lock-warning-sr"
        role={capsLockWarning ? 'alert' : undefined}
        aria-live={capsLockWarning ? 'assertive' : undefined}
        data-testid="caps-lock-warning-sr"
      >
        {capsLockWarning
          ? 'Caps Lock is on. Korean jamo input may behave unexpectedly. Turn off Caps Lock.'
          : ''}
      </div>
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        className="game-canvas"
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={handleCanvasMouseLeave}
        style={{ cursor: onCanvasClick ? 'pointer' : 'default' }}
        role="img"
        aria-label={canvasAriaLabel}
      />
      <aside className="stage-info">
        <h2>
          <span className="lang-badge">{languageLabel}</span> {stage?.name}
          {stage?.language === 'es' && stage.accentMode && (
            <span className={`mode-badge mode-${stage.accentMode}`}>
              {stage.accentMode === 'strict' ? '⌨️ Strict' : '⌨️ Loose'}
            </span>
          )}
        </h2>
        <p>{stage?.description}</p>
        {stage?.language === 'es' && stage.accentMode && (
          <div className="keyboard-mode-info">
            {stage.accentMode === 'strict' ? (
              <small>⚠️ 스페인어 키보드 필요: á, é, í, ó, ú, ñ 직접 입력</small>
            ) : (
              <small>✓ 영어 키보드 가능: a→á, e→é 자동 인식</small>
            )}
          </div>
        )}
        <div
          className="missions"
          role="list"
          aria-label={`Stage missions for ${stage?.name ?? 'this stage'}`}
        >
          <h3 id="stage-missions-heading">Missions</h3>
          {stage?.missions.map((m) => (
            <div key={m.id} className="mission" role="listitem">
              <strong>{m.name}</strong>
              <p>{m.description}</p>
            </div>
          ))}
        </div>
        <div className="hud-info" role="region" aria-labelledby="hud-heading">
          <h3 id="hud-heading" className="visually-hidden">
            Game stats
          </h3>
          <p aria-hidden="true">Score: {state.score}</p>
          <p aria-hidden="true">Defeated: {state.enemiesDefeated}</p>
          <p aria-hidden="true">Combo: {state.combo} (max: {state.comboMax})</p>
          <p aria-hidden="true">WPM: {state.wpm.toFixed(0)}</p>
          <p aria-hidden="true">ACC: {state.accuracy.toFixed(0)}%</p>
        </div>
        {/* 목숨과 남은 시간 — hud-info(스크린리더 영역) 밖에 둔다.
            타이머는 0.1초마다 갱신되므로 SR에 노출하면 계속 읽어 버린다. */}
        <div className="word-timer-block">
          <p className="word-timer-lives" data-testid="stage-lives">
            Lives: {'♥'.repeat(state.lives)}
            {'♡'.repeat(Math.max(0, 3 - state.lives))}
          </p>
          <div className="word-timer" aria-hidden="true">
            <div
              className={`word-timer__fill${remainingPct < 30 ? ' word-timer__fill--low' : ''}`}
              style={{ width: `${remainingPct}%` }}
            />
          </div>
        </div>
        {abilityReady && maxAbilityUses > 0 && (
          <div className="ability-block">
            <button
              type="button"
              className="ability-btn"
              onClick={useHint}
              disabled={abilityUses <= 0}
              aria-label={`${ABILITY_LABEL[ability].ko} ${abilityUses}회 남음`}
            >
              💡 {ABILITY_LABEL[ability].ko} {abilityUses}
            </button>
            {hintChar && (
              <p className="ability-hint" data-testid="ability-hint">
                다음 글자: <strong>{hintChar}</strong>
              </p>
            )}
          </div>
        )}
        <div className="hover-hint">
          <small>{t('tipHoverForMeaning', getNativeLanguage())}</small>
        </div>
        <div className="audio-controls">
          <h3>Audio</h3>
          <div className="audio-toggle">
            <button
              onClick={toggleSound}
              className="toggle-btn"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? '🔊' : '🔇'} {soundEnabled ? 'On' : 'Off'}
            </button>
          </div>
          {soundEnabled && (
            <div className="volume-slider">
              <label htmlFor="stage-volume-slider">
                Volume: {Math.round(volume * 100)}%
              </label>
              <input
                id="stage-volume-slider"
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={volume}
                onChange={handleVolumeChange}
                aria-label="Sound effects volume"
                aria-valuetext={`${Math.round(volume * 100)} percent`}
              />
            </div>
          )}
        </div>
        <button
          onClick={onBackToMenu}
          aria-label="Back to menu (Escape)"
          className="stage-back-btn"
        >
          Back to Menu (Esc)
        </button>
      </aside>

      {hoveredTarget && stage && (
        <EnemyTooltip
          target={hoveredTarget.target}
          x={hoveredTarget.mouseX}
          y={hoveredTarget.mouseY}
          language={stage.language}
          onTtsPlay={playTts}
          onClose={() => setHoveredTarget(null)}
        />
      )}
    </div>
  );
}