/**
 * Words a leaderboard nickname must not contain. Used by checkNickname in the browser
 * and on the server. No list catches everything: the README explains how to remove
 * a name by hand.
 */

/** Blocked anywhere in a name, even inside other words ("xXhitlerXx"). */
export const BLOCKED_ANYWHERE: readonly string[] = [
  // Pretending to be the people running the site
  'admin',
  'moderator',

  // English swear words and insults
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'whore',
  'slut',
  'pussy',
  'asshole',
  'bastard',
  'wanker',
  'retard',
  'faggot',
  'dildo',
  'penis',
  'vagina',
  'porn',

  // German swear words and insults
  'hure',
  'fotze',
  'ficken',
  'fick',
  'wichser',
  'arschloch',
  'schlampe',
  'nutte',
  'missgeburt',
  'spast',
  'behindert',
  'schwuchtel',

  // Racist slurs and hate
  'nigga',
  'nigger',
  'negger',
  'neger',
  'kanake',
  'killall',
  'killallarabs',

  // Nazi words and codes
  'hitler',
  'nazi',
  'siegheil',
  'holocaust',
  'auschwitz',
  'whitepower',
  'whitepride',
  'kkk',
  '1488',

  // Added by hand
  'israel'
];

/** Short words that also occur inside harmless names ("Class", "Jessica"): blocked only as a whole word. */
export const BLOCKED_WHOLE_WORDS: readonly string[] = [
  'mod',
  'support',
  'staff',
  'official',
  'ss',
  'sa',
  'ass',
  'dick',
  'cock',
  'fag',
  'rape',
  'cum',
  'sex',
  'hoe',
  'kys',
  '88',
];
