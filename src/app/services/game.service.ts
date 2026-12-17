import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { DAILY } from '../models/daily.model';
import { GameModeId } from '../models/game-mode.model';
import { MineRule, Position } from '../models/match.model';
import {
  DifficultyId,
  GameConfig,
  GameStatus,
  normalizeConfig,
  PresetId,
  PRESETS,
} from '../models/game.model';
import { GameReport, MoveKind, RankedMove, RankedTicket } from '../models/leaderboard.model';
import { BestTimeKey, BestTimesService } from './best-times.service';
import { DailyService } from './daily.service';
import { LeaderboardService } from './leaderboard.service';
import { buildRankedMinefield, seededRandom } from './ranked-replay';
import { QuestService } from './quest.service';
import { SettingsService } from './settings.service';
import {
  bounceFlag,
  chordCell,
  countFlags,
  coverHitMines,
  createEmptyBoard,
  flagAllMines,
  Grid,
  isLost,
  isWon,
  placeMines,
  RandomFn,
  revealCell,
  toggleFlag,
} from './board-logic';
import { findHint, generateNoGuessBoard, Hint } from './solver';

/** Bouncy flags: how often a flag hops. */
const BOUNCE_EVERY_MS = 6000;

/** How long "Mine hit" stays on screen. A bit shorter than its CSS animation (board.scss). */
const PENALTY_FLASH_MS = 1300;

export interface PenaltyFlash {
  /** New for every hit, so the message pops up again after a quick second hit. */
  id: number;
  seconds: number;
}

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly bestTimes = inject(BestTimesService);
  private readonly settings = inject(SettingsService);
  private readonly quests = inject(QuestService);
  private readonly leaderboard = inject(LeaderboardService);
  private readonly dailyBoard = inject(DailyService);

  readonly difficulty = signal<DifficultyId>('beginner');
  readonly config = signal<GameConfig>(PRESETS[0]);
  readonly board = signal<Grid>(createEmptyBoard(PRESETS[0].rows, PRESETS[0].cols));
  readonly status = signal<GameStatus>('ready');
  /** When on, a normal click places or removes flags instead of revealing. */
  readonly flagMode = signal(false);
  readonly elapsedSeconds = signal(0);
  readonly isNewBest = signal(false);
  /** Whether the current board was checked to be solvable without guessing. */
  private readonly noGuessBoard = signal(false);
  /** True when no-guess mode was on but no solvable board was found in time. */
  readonly noGuessFallback = signal(false);
  /** The current hint, shown until the next move. */
  readonly hint = signal<Hint | null>(null);
  /** True right after asking for a hint when no move could be proven. */
  readonly noHintAvailable = signal(false);
  /** Games won with hints don't count for best times. */
  readonly hintsUsed = signal(0);
  /** Counted for quests: flags the player placed, and chords that opened something. */
  private flagsPlaced = 0;
  private chords = 0;

  /** Playing the daily board: Intermediate, the same for everyone, started on a fixed cell. */
  readonly daily = signal(false);
  /**
   * How the current daily run counts: 'counted' uses today's attempt, 'practice' comes after
   * it, 'guest' is a player who hasn't joined. Null before the run starts.
   */
  readonly dailyRun = signal<'counted' | 'practice' | 'guest' | null>(null);

  /** 'match' while a 1v1 round is set up or played. The match rules replace the settings. */
  readonly mode = signal<'solo' | 'match'>('solo');
  /** The game mode of this game. Fixed when the game starts; 1v1 rounds always play Normal. */
  readonly gameMode = signal<GameModeId>(this.chosenGameMode());
  /** Blocks clicks, for example during the 1v1 countdown. */
  readonly inputLocked = signal(false);
  readonly mineRule = signal<MineRule>('defeat');
  readonly penaltySeconds = signal(0);
  readonly minesHit = signal(0);
  /** The short "Mine hit, +10 s" message after a mine under the time penalty. */
  readonly penaltyFlash = signal<PenaltyFlash | null>(null);
  /** Shown time: elapsed time plus penalties. */
  readonly displaySeconds = computed(
    () => this.elapsedSeconds() + this.minesHit() * this.penaltySeconds(),
  );

  /** Before the first click this follows the setting; after it, the actual board. */
  readonly isNoGuess = computed(() => {
    if (this.status() !== 'ready') return this.noGuessBoard();
    return this.daily()
      ? (this.dailyBoard.puzzle()?.noGuess ?? true)
      : this.settings.settings().noGuess;
  });

  /** Which best-time record this game counts for. Custom boards have none. */
  readonly bestTimeKey = computed((): BestTimeKey | null => {
    const difficulty = this.difficulty();
    // Records are only for the normal game, so a mode can't make them easier or harder.
    if (difficulty === 'custom' || this.gameMode() !== 'normal' || this.daily()) return null;
    return this.isNoGuess() ? `${difficulty}-ng` : difficulty;
  });

  readonly minesLeft = computed(() => this.config().mines - countFlags(this.board()));
  readonly isOver = computed(() => ['won', 'lost', 'stopped'].includes(this.status()));

  /** Replaceable in tests to get a predictable board. */
  random: RandomFn = Math.random;

  private timerId: ReturnType<typeof setInterval> | undefined;
  private bounceTimer: ReturnType<typeof setInterval> | undefined;
  private startedAt = 0;
  private finalMs = 0;
  private flashTimer: ReturnType<typeof setTimeout> | undefined;
  private flashCount = 0;

  /** Leaderboard: the server's seed for this game, or null if it isn't ranked. */
  private ticket: RankedTicket | null = null;
  /** Leaderboard: every move with its time, so the server can play the game again. */
  private moves: RankedMove[] = [];
  /** Leaderboard: how the mines were placed, for the server to do the same. */
  private generation = { attempts: 1, safeArea: true };

  constructor() {
    // Joining the leaderboard (or a saved profile at start) asks for a seed for this game.
    effect(() => {
      if (this.leaderboard.profile() && untracked(this.status) === 'ready') {
        untracked(() => this.prepareRanked());
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.stopTimer();
      clearTimeout(this.flashTimer);
    });
  }

  newGame(): void {
    const { rows, cols } = this.config();
    this.stopTimer();
    this.board.set(createEmptyBoard(rows, cols));
    this.status.set('ready');
    this.elapsedSeconds.set(0);
    this.isNewBest.set(false);
    this.noGuessBoard.set(false);
    this.noGuessFallback.set(false);
    this.clearHint();
    this.hintsUsed.set(0);
    this.flagsPlaced = 0;
    this.chords = 0;
    this.minesHit.set(0);
    clearTimeout(this.flashTimer);
    this.penaltyFlash.set(null);
    this.finalMs = 0;
    this.gameMode.set(this.chosenGameMode());
    if (this.gameMode() === 'no-flags') this.flagMode.set(false);
    this.ticket = null;
    this.moves = [];
    this.leaderboard.lastResult.set(null);
    this.dailyRun.set(null);
    this.dailyBoard.lastRun.set(null);
    if (this.daily()) {
      // The start cell is outlined like a hint until the run starts.
      this.hint.set({ kind: 'safe', ...DAILY.start });
      void this.dailyBoard.load(false);
    }
    this.prepareRanked();
  }

  /** Opens today's daily board. Another difficulty, a mode or a 1v1 match leaves it. */
  startDaily(): void {
    if (this.mode() === 'match') return;
    const preset = PRESETS.find((p) => p.id === DAILY.preset)!;
    this.daily.set(true);
    this.difficulty.set(preset.id);
    this.config.set({ rows: preset.rows, cols: preset.cols, mines: preset.mines });
    this.newGame();
  }

  /**
   * Only plain games count for the leaderboard: alone, on a standard difficulty, in the
   * Normal mode. (Hints are checked at the end.)
   */
  private rankedDifficulty(): PresetId | null {
    const difficulty = this.difficulty();
    if (
      this.mode() !== 'solo' ||
      this.gameMode() !== 'normal' ||
      difficulty === 'custom' ||
      this.daily()
    ) {
      return null;
    }
    return difficulty;
  }

  private prepareRanked(): void {
    const difficulty = this.rankedDifficulty();
    if (difficulty && this.leaderboard.profile()) this.leaderboard.prepare(difficulty);
  }

  /** Picks a mode from the modes dialog. It starts a new game: a mode can't change halfway. */
  setGameMode(mode: GameModeId): void {
    if (!this.quests.isModeUnlocked(mode) || this.mode() === 'match') return;
    this.daily.set(false);
    this.settings.update({ gameMode: mode });
    this.newGame();
  }

  private chosenGameMode(): GameModeId {
    if (this.mode() === 'match' || this.daily()) return 'normal';
    const mode = this.settings.settings().gameMode;
    return this.quests.isModeUnlocked(mode) ? mode : 'normal';
  }

  /** 1v1: show an empty board of the right size and block input until the countdown ends. */
  prepareMatch(difficulty: DifficultyId, rule: MineRule, penaltySeconds: number): void {
    this.mode.set('match');
    this.setDifficulty(difficulty);
    this.mineRule.set(rule);
    this.penaltySeconds.set(rule === 'penalty' ? penaltySeconds : 0);
    this.inputLocked.set(true);
  }

  /** 1v1: start the round on the board both players share, with the same opening. */
  startMatchRound(minefield: Grid, start: Position): void {
    this.board.set(revealCell(minefield, start.row, start.col));
    this.status.set('playing');
    this.inputLocked.set(false);
    this.startTimer();
  }

  /** 1v1: end the round early because the result is already decided. */
  stopMatchRound(): void {
    if (this.status() !== 'playing') return;
    this.updateElapsed();
    this.stopTimer();
    this.status.set('stopped');
  }

  leaveMatch(): void {
    this.mode.set('solo');
    this.inputLocked.set(false);
    this.mineRule.set('defeat');
    this.penaltySeconds.set(0);
    this.newGame();
  }

  /** Exact time including penalties, in milliseconds, for comparing 1v1 results. */
  totalMs(): number {
    const elapsed = this.status() === 'playing' ? this.runningMs() : this.finalMs;
    return elapsed + this.minesHit() * this.penaltySeconds() * 1000;
  }

  setDifficulty(id: DifficultyId, custom?: GameConfig): void {
    const preset = PRESETS.find((p) => p.id === id);
    const config = preset ?? normalizeConfig(custom ?? this.config());
    this.daily.set(false);
    this.difficulty.set(id);
    this.config.set({ rows: config.rows, cols: config.cols, mines: config.mines });
    this.newGame();
  }

  setFlagMode(on: boolean): void {
    if (on && this.gameMode() === 'no-flags') return;
    this.flagMode.set(on);
  }

  /** Normal click or tap. */
  primaryAction(row: number, col: number): void {
    if (this.flagMode()) {
      this.secondaryAction(row, col);
    } else if (!this.board()[row][col].isRevealed) {
      this.reveal(row, col);
    } else if (this.settings.settings().chordOnClick) {
      this.chord(row, col);
    }
  }

  /** Right-click, Shift+Click or long press: flag hidden cells, chord numbers. */
  secondaryAction(row: number, col: number): void {
    if (this.board()[row][col].isRevealed) {
      this.chord(row, col);
    } else {
      this.toggleFlag(row, col);
    }
  }

  revealOrChord(row: number, col: number): void {
    if (this.board()[row][col].isRevealed) {
      this.chord(row, col);
    } else {
      this.reveal(row, col);
    }
  }

  reveal(row: number, col: number): void {
    if (this.inputLocked() || this.isOver() || this.board()[row][col].isFlagged) return;

    if (this.status() === 'ready') {
      if (this.daily()) {
        if (!this.startDailyRun(row, col)) return;
      } else {
        const difficulty = this.rankedDifficulty();
        this.ticket = difficulty ? this.leaderboard.take(difficulty) : null;
        this.board.set(this.createMinefield(row, col));
      }
      this.status.set('playing');
      this.startTimer();
    }
    this.recordMove('r', row, col);
    this.applyMove(revealCell(this.board(), row, col));
  }

  toggleFlag(row: number, col: number): void {
    if (this.inputLocked() || this.isOver() || this.gameMode() === 'no-flags') return;
    // The daily run must start with the start cell, so the server can rebuild the board.
    if (this.daily() && this.status() === 'ready') return;
    this.clearHint();
    this.recordMove('f', row, col);
    const next = toggleFlag(this.board(), row, col);
    if (next[row][col].isFlagged && !this.board()[row][col].isFlagged) this.flagsPlaced++;
    this.board.set(next);
  }

  /** Points out one move that logic proves is right. Only works once the game has started. */
  showHint(): void {
    if (this.status() !== 'playing' || this.mode() === 'match' || this.daily()) return;
    const hint = findHint(this.board());
    this.hint.set(hint);
    this.noHintAvailable.set(hint === null);
    if (hint) this.hintsUsed.update((count) => count + 1);
  }

  chord(row: number, col: number): void {
    if (this.inputLocked() || this.status() !== 'playing') return;
    this.recordMove('c', row, col);
    const next = chordCell(this.board(), row, col);
    if (next !== this.board()) this.chords++;
    this.applyMove(next);
  }

  /** Places the mines around the first click, solvable without guessing if that mode is on. */
  private createMinefield(row: number, col: number): Grid {
    const { safeArea, noGuess } = this.settings.settings();
    const { mines } = this.config();
    // A ranked game takes its mines from the server's seed, so the server can rebuild them.
    const random = this.ticket ? seededRandom(this.ticket.seed) : this.random;
    if (!noGuess) {
      this.generation = { attempts: 1, safeArea };
      return placeMines(this.board(), mines, row, col, random, safeArea);
    }
    // No-guess boards always start with an opening, otherwise the first move is already a guess.
    const generated = generateNoGuessBoard(this.board(), mines, row, col, random);
    this.generation = { attempts: generated.attempts, safeArea: true };
    this.noGuessBoard.set(generated.noGuess);
    this.noGuessFallback.set(!generated.noGuess);
    return generated.grid;
  }

  /**
   * The daily board's mines come from the day's seed, placed around the start cell, so
   * everyone gets the same board. Other cells can't start the run.
   */
  private startDailyRun(row: number, col: number): boolean {
    const puzzle = this.dailyBoard.puzzle();
    if (!puzzle || row !== DAILY.start.row || col !== DAILY.start.col) return false;
    if (this.dailyBoard.counts()) {
      this.dailyRun.set('counted');
      this.dailyBoard.begin();
    } else {
      this.dailyRun.set(this.leaderboard.profile() ? 'practice' : 'guest');
    }
    const { mines } = this.config();
    this.board.set(
      buildRankedMinefield(this.board(), mines, row, col, puzzle.seed, puzzle.attempts, true),
    );
    this.generation = { attempts: puzzle.attempts, safeArea: true };
    this.noGuessBoard.set(puzzle.noGuess);
    return true;
  }

  private clearHint(): void {
    this.hint.set(null);
    this.noHintAvailable.set(false);
  }

  private applyMove(next: Grid): void {
    if (next !== this.board()) this.clearHint();
    if (this.mineRule() === 'penalty' && isLost(next)) {
      const covered = coverHitMines(next);
      next = covered.grid;
      this.minesHit.update((count) => count + covered.hit);
      this.showPenaltyFlash(covered.hit * this.penaltySeconds());
    }
    this.board.set(next);
    if (isLost(next)) {
      this.endGame('lost');
    } else if (isWon(next)) {
      this.board.set(flagAllMines(next));
      this.endGame('won');
    }
  }

  private showPenaltyFlash(seconds: number): void {
    this.penaltyFlash.set({ id: ++this.flashCount, seconds });
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.penaltyFlash.set(null), PENALTY_FLASH_MS);
    if (this.settings.settings().haptics) navigator.vibrate?.(120);
  }

  private endGame(result: 'won' | 'lost'): void {
    this.updateElapsed();
    this.stopTimer();
    this.status.set(result);

    const key = this.bestTimeKey();
    if (result === 'won' && key && this.hintsUsed() === 0 && this.mode() === 'solo') {
      this.isNewBest.set(this.bestTimes.record(key, this.elapsedSeconds()));
    }
    // A 1v1 round is reported by the match, which knows who won.
    if (this.mode() === 'solo') this.reportToQuests(result);
    if (this.dailyRun() === 'counted') {
      void this.dailyBoard.finish(result === 'won', this.gameReport());
    } else if (result === 'won') {
      this.reportToLeaderboard();
    }
  }

  /** Sends a won game with its moves. Games with hints, or without a seed, don't count. */
  private reportToLeaderboard(): void {
    if (!this.leaderboard.profile() || !this.rankedDifficulty() || this.hintsUsed() > 0) return;
    if (!this.ticket) {
      this.leaderboard.lastResult.set({ state: 'unranked' });
      return;
    }
    void this.leaderboard.submit(this.ticket, this.gameReport());
  }

  private gameReport(): GameReport {
    return {
      ms: this.finalMs,
      safeArea: this.generation.safeArea,
      attempts: this.generation.attempts,
      noGuess: this.noGuessBoard(),
      moves: this.moves,
    };
  }

  /** Moves before the first reveal (flags) happen at 0 ms: the clock hasn't started. */
  private recordMove(kind: MoveKind, row: number, col: number): void {
    const ms = this.status() === 'ready' ? 0 : this.runningMs();
    this.moves.push([kind, row, col, ms]);
  }

  private reportToQuests(result: 'won' | 'lost'): void {
    const difficulty = this.difficulty();
    if (result === 'lost') {
      this.quests.record({ type: 'game-lost', difficulty, chords: this.chords });
      return;
    }
    this.quests.record({
      type: 'game-won',
      difficulty,
      seconds: this.elapsedSeconds(),
      noGuess: this.isNoGuess(),
      hintsUsed: this.hintsUsed(),
      flagsPlaced: this.flagsPlaced,
      chords: this.chords,
    });
  }

  private startTimer(): void {
    this.startedAt = Date.now();
    this.timerId = setInterval(() => this.updateElapsed(), 250);
    if (this.gameMode() === 'bouncy') {
      this.bounceTimer = setInterval(
        () => this.board.set(bounceFlag(this.board(), this.random)),
        BOUNCE_EVERY_MS,
      );
    }
  }

  private stopTimer(): void {
    clearInterval(this.timerId);
    clearInterval(this.bounceTimer);
    this.timerId = undefined;
    this.bounceTimer = undefined;
  }

  /** Never negative, even if the computer's clock is set back during a game. */
  private runningMs(): number {
    return Math.max(0, Date.now() - this.startedAt);
  }

  private updateElapsed(): void {
    this.finalMs = this.runningMs();
    this.elapsedSeconds.set(Math.floor(this.finalMs / 1000));
  }
}
