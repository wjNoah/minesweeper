/** Settings for the published site (npm run build). */
export const environment = {
  /**
   * The 1v1 relay on Cloudflare (see "Online 1v1 server" in the README).
   * Empty: online 1v1 is hidden and only the bot is offered.
   */
  relayUrl: 'wss://minesweeper-relay.notschi1504.workers.dev',
  /**
   * The online leaderboard, served by the same Worker (README: "Online leaderboard").
   * Empty: the leaderboard is hidden and the game never contacts it.
   */
  leaderboardUrl: 'https://minesweeper-relay.notschi1504.workers.dev',
};
