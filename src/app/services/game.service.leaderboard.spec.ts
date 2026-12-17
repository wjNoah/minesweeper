import { TestBed } from '@angular/core/testing';
import { GameReport, RankedTicket } from '../models/leaderboard.model';
import { GameService } from './game.service';
import { LEADERBOARD_STORAGE_KEY, LeaderboardService } from './leaderboard.service';
import { buildRankedMinefield, replayGame } from './ranked-replay';
import { createEmptyBoard } from './board-logic';
import { SettingsService } from './settings.service';

const TICKET: RankedTicket = { id: 'game-1', seed: 987654, difficulty: 'expert' };

/** Ranked games: what the game sends must pass the server's check (ranked-replay.ts). */
describe('GameService and the leaderboard', () => {
  let game: GameService;
  let leaderboard: LeaderboardService;
  let take: ReturnType<typeof vi.spyOn>;
  let submit: ReturnType<typeof vi.spyOn>;

  /** Plays the whole board like a person: a flag, then every safe cell, 50 ms apart. */
  function playToWin(): void {
    game.reveal(8, 15);
    const mine = game
      .board()
      .flat()
      .find((cell) => cell.hasMine)!;
    vi.advanceTimersByTime(50);
    game.toggleFlag(mine.row, mine.col);
    for (const cell of game.board().flat()) {
      if (!cell.hasMine && !game.board()[cell.row][cell.col].isRevealed) {
        vi.advanceTimersByTime(50);
        game.reveal(cell.row, cell.col);
      }
    }
    expect(game.status()).toBe('won');
  }

  const sentReport = () => submit.mock.calls[0][1] as GameReport;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      LEADERBOARD_STORAGE_KEY,
      JSON.stringify({ nickname: 'Anna', key: 'ABCDEFGHJKMNPQRSTUVW' }),
    );
    vi.useFakeTimers();
    leaderboard = TestBed.inject(LeaderboardService);
    vi.spyOn(leaderboard, 'prepare').mockImplementation(() => undefined);
    take = vi.spyOn(leaderboard, 'take').mockReturnValue(TICKET);
    submit = vi.spyOn(leaderboard, 'submit').mockResolvedValue();
    game = TestBed.inject(GameService);
    game.setDifficulty('expert');
  });

  afterEach(() => vi.useRealTimers());

  it('asks for a seed for each new ranked game', () => {
    expect(leaderboard.prepare).toHaveBeenCalledWith('expert');
  });

  it('places the mines from the server’s seed', () => {
    game.reveal(8, 15);
    const expected = buildRankedMinefield(
      createEmptyBoard(16, 30),
      99,
      8,
      15,
      TICKET.seed,
      1,
      true,
    );
    expect(game.board().map((row) => row.map((cell) => cell.hasMine))).toEqual(
      expected.map((row) => row.map((cell) => cell.hasMine)),
    );
  });

  it('sends a won game that the server accepts', () => {
    playToWin();
    const report = sentReport();
    expect(report.moves[1][0]).toBe('f');
    expect(replayGame('expert', TICKET.seed, report)).toEqual({
      ok: true,
      board: 'expert',
      ms: report.ms,
    });
  });

  it('a no-guessing game is accepted on its own board, with the generator’s tries', () => {
    TestBed.inject(SettingsService).update({ noGuess: true });
    game.newGame();
    playToWin();
    const report = sentReport();
    expect(report.noGuess).toBe(true);
    expect(replayGame('expert', TICKET.seed, report)).toMatchObject({
      ok: true,
      board: 'expert-ng',
    });
  });

  it('does not send a game won with a hint', () => {
    game.reveal(8, 15);
    game.showHint();
    playToWinFromHere();
    expect(submit).not.toHaveBeenCalled();
  });

  it('custom boards and other modes are not ranked', () => {
    game.setDifficulty('custom', { rows: 9, cols: 9, mines: 10 });
    game.reveal(4, 4);
    expect(take).not.toHaveBeenCalled();
  });

  it('says when a game had no seed, so it could not be ranked', () => {
    take.mockReturnValue(null);
    game.newGame();
    playToWin();
    expect(submit).not.toHaveBeenCalled();
    expect(leaderboard.lastResult()).toEqual({ state: 'unranked' });
  });

  function playToWinFromHere(): void {
    for (const cell of game.board().flat()) {
      if (!cell.hasMine) game.reveal(cell.row, cell.col);
    }
  }
});
