/**
 * Finds messages that push for money before the checks are done. It only shows a warning and never blocks,
 * so it may be wrong now and then. English and common Ugandan phrases.
 */
const MONEY = /\b(deposit|down ?payment|part ?payment|booking|commitment|reservation|holding|facilitation|processing|mobile money|momo|airtel money|mtn money|cash|money|shs|ugx|ssente|sente|instal?ments?)\b/i;
const ASK = /\b(pay|paid|payment|send|transfer|deposit|wire|bring|give|sasula|sasule|weereza|fees?|first|today|now|urgent|quickly|before|secure|reserve|hold)\b/i;
const CLEAR = /\b(booking fee|commitment fee|reservation fee|facilitation fee|holding fee|down ?payment|pay (a |the |some )?deposit|send (a |the |some )?(deposit|money)|deposit (today|now|first))\b/i;

export const asksForDeposit = (message: string): boolean => CLEAR.test(message) || (MONEY.test(message) && ASK.test(message.replace(MONEY, " ")));
