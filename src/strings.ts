import type { JudgeId, Language, Refusal } from '../proxy/game/types'

interface Strings {
  title: string
  appTitle: string
  intro: string
  everyonesPhone: string
  onePhone: string
  joinWithCode: string
  thisIsTv: string
  judgeNote: string
  carryOn: (code: string) => string
  code: string
  yourName: string
  playerName: string
  whatHappened: string
  whatName: string
  join: string
  back: string
  codeOnScreen: string
  lobby: string
  tvOpen: string
  tvWaiting: string
  addPlayer: string
  addToPhone: string
  remove: (name: string) => string
  watching: (n: number) => string
  sendAway: string
  kids: string
  kidsOff: string
  kidsOffYes: string
  kidsNote: string
  start: string
  needMore: string
  alreadyOn: string
  watch: string
  youRescue: string
  rescues: (name: string) => string
  judgeTonight: Record<JudgeId, string>
  judgeName: Record<JudgeId, string>
  twistersThink: string
  startThinking: string
  startThinkingName: (name: string) => string
  howOut: string
  howOutName: (name: string) => string
  planHint: string
  planHintTable: string
  planReady: string
  whatWrong: string
  twistHint: (name: string) => string
  twistHintTable: string
  twistWho: string
  sendSecret: string
  toBets: string
  thinksPlan: (name: string) => string
  othersWrite: string
  waiting: string
  change: string
  picking: (judge: string) => string
  whatNow: string
  answerHint: string
  send: string
  tvAnswer: (name: string) => string
  willEscape: (name: string) => string
  betHint: string
  betHintTable: string
  escapes: string
  fails: string
  ready: string
  betsOn: string
  hear: string
  thinks: (judge: string) => string
  saved: string
  lost: string
  points: (n: number) => string
  noPoints: string
  why: { rescue: string; twist: string; bet: string }
  next: string
  toEnd: string
  won: (names: string, many: boolean) => string
  best: (name: string) => string
  again: string
  handTo: (name: string) => string
  dontPeek: string
  iAm: (name: string) => string
  seconds: (n: number) => string
  away: string
  reconnecting: string
  gone: string
  goneNote: string
  home: string
  offline: string
  leaveGame: string
  leaveSure: string
  stay: string
  refusals: Partial<Record<Refusal | 'gone' | 'offline' | 'busy' | 'guesses' | 'unchecked' | 'noCode', string>>
  homeAria: string
  languageLabel: string
  footer: { label: string; code: string; privacy: string; hosting: string }
}

const et: Strings = {
  title: 'Päästeplaan',
  appTitle: 'AI Seiklus',
  intro: 'Teie mõtlete välja plaani, vari seinal otsustab, kas see päästab.',
  everyonesPhone: 'Igaühel oma telefon',
  onePhone: 'Üks telefon käib ringi',
  joinWithCode: 'Mul on kood',
  thisIsTv: 'See ekraan on telekas',
  judgeNote: 'Mängida saab kolme kuni kuue inimesega. Kohtuniku jutu kirjutab tehisintellekt. Talle saadetakse nimed ja kõik, mida te kirjutate.',
  carryOn: (code) => `Tagasi mängu ${code}`,
  code: 'Mängu kood',
  yourName: 'Sinu nimi',
  playerName: 'Mängija nimi',
  whatHappened: 'Mis juhtus?',
  whatName: 'Kuidas sind hüütakse?',
  join: 'Liitu',
  back: 'Tagasi',
  codeOnScreen: 'Kood on telekas või selle telefonis, kes mängu alustas.',
  lobby: 'Kes mängivad?',
  tvOpen: 'Ava telefonis games.khe.ee/adventure ja kirjuta kood',
  tvWaiting: 'Ootame esimest mängijat.',
  addPlayer: 'Lisa mängija',
  addToPhone: 'Lisa siia telefoni veel üks mängija',
  remove: (name) => `Eemalda ${name}`,
  watching: (n) => (n === 1 ? 'Üks ekraan vaatab pealt.' : `${n} ekraani vaatab pealt.`),
  sendAway: 'Eemalda',
  kids: 'Lapsed mängivad kaasa',
  kidsOff: 'Siis on kohtunikud teravama keelega. Kas kõik mängijad on täiskasvanud?',
  kidsOffYes: 'Jah, kõik on täiskasvanud',
  kidsNote: 'Kirjutage ainult eesnimesid, mitte perenimesid ega aadresse.',
  start: 'Alusta mängu',
  needMore: 'Vaja on vähemalt kolme mängijat.',
  alreadyOn: 'See mäng juba käib',
  watch: 'Vaatan pealt',
  youRescue: 'Sina päästad',
  rescues: (name) => `${name} päästab`,
  judgeTonight: {
    granny: 'Otsustab range vanaema. Talle meeldivad viisakus ja puhtad nõud.',
    pirate: 'Otsustab vana piraat. Talle meeldivad julgus ja suured sõnad.',
    official: 'Otsustab väsinud ametnik. Talle meeldivad kord ja lühike jutt.',
    child: 'Otsustab kuueaastane. Talle meeldivad loomad ja jäätis.',
  },
  judgeName: { granny: 'Vanaema', pirate: 'Piraat', official: 'Ametnik', child: 'Kuueaastane' },
  twistersThink: 'Sina mõtled samal ajal salaja välja, mis läheb viltu.',
  startThinking: 'Hakkan mõtlema',
  startThinkingName: (name) => `${name} hakkab mõtlema`,
  howOut: 'Kuidas te pääsete?',
  howOutName: (name) => `${name}, kuidas te pääsete?`,
  planHint: 'Üks või kaks lauset. Varsti näevad seda kõik.',
  planHintTable: 'Ütle plaan valjusti välja ja kirjuta siis lühidalt üles.',
  planReady: 'Plaan on valmis',
  whatWrong: 'Mis läheb viltu?',
  twistHint: (name) => `${name} seda praegu ei näe. Kohtunik valib kõigi omadest ühe.`,
  twistHintTable: 'Teised pakuvad kordamööda. Kirjuta üles see, mille üle kõige rohkem naerdi.',
  twistWho: 'Kes selle välja mõtles?',
  sendSecret: 'Saada salaja',
  toBets: 'Edasi',
  thinksPlan: (name) => `${name} mõtleb plaani välja`,
  othersWrite: 'Teised kirjutavad salaja, mis läheb viltu.',
  waiting: 'Ootame teisi',
  change: 'Muudan oma vastust',
  picking: (judge) => `${judge} valib, mis läheb viltu`,
  whatNow: 'Mis nüüd?',
  answerHint: 'Üks lause, millega end välja räägid.',
  send: 'Saada',
  tvAnswer: (name) => `${name} otsib väljapääsu, teised panustavad.`,
  willEscape: (name) => `Kas ${name} pääseb?`,
  betHint: 'Vii oma nupp ühele poole. Teised näevad seda alles siis, kui kõik on valmis.',
  betHintTable: 'Igaüks puudutab oma nuppu, kuni see on õigel poolel.',
  escapes: 'Pääseb',
  fails: 'Ei pääse',
  ready: 'Valmis',
  betsOn: 'Panused on laual',
  hear: 'Kuula otsust',
  thinks: (judge) => `${judge} mõtleb`,
  saved: 'Pääsesite!',
  lost: 'Seekord ei pääsenud!',
  points: (n) => `+${n}`,
  noPoints: 'Seekord punkte ei tulnud.',
  why: { rescue: 'Sinu plaan päästis.', twist: 'Kohtunik valis sinu vimka.', bet: 'Panus läks täkkesse.' },
  next: 'Järgmine häda',
  toEnd: 'Kes võitis?',
  won: (names, many) => `${names} ${many ? 'võitsid' : 'võitis'}!`,
  best: (name) => `Õhtu parima vimka mõtles välja ${name}:`,
  again: 'Uus mäng',
  handTo: (name) => `Anna telefon edasi: ${name}`,
  dontPeek: 'Teised ei piilu.',
  iAm: (name) => `Mina olen ${name}`,
  seconds: (n) => (n === 1 ? '1 sekund' : `${n} sekundit`),
  away: 'eemal',
  reconnecting: 'Ühendus katkes. Ühendan uuesti.',
  gone: 'See mäng on läbi',
  goneNote: 'Mäng kaob, kui keegi pole seda kaks tundi mänginud või kui server vahepeal uuenes.',
  home: 'Algusesse',
  offline: 'Internetti ei ole. Mängida saab siis, kui ühendus on tagasi.',
  leaveGame: 'Lahku mängust',
  leaveSure: 'Kas lahkud mängust? Teised saavad edasi mängida.',
  stay: 'Mängin edasi',
  refusals: {
    full: 'Selles mängus rohkem kohti ei ole.',
    busy: 'Praegu käib liiga palju mänge. Proovi natukese aja pärast uuesti.',
    guesses: 'Liiga palju valesid koode. Proovi tunni aja pärast uuesti.',
    started: 'See mäng juba käib.',
    empty: 'Kirjuta enne midagi.',
    long: 'See on liiga pikk.',
    taken: 'Sellise nimega mängija juba on.',
    blocked: 'Seda ei saa teistele näidata. Kirjuta teisiti.',
    unchecked: 'Teksti kontroll ei vastanud. Saada uuesti.',
    offline: 'Ei saanud ühendust. Proovi uuesti.',
    gone: 'See mäng on läbi.',
    noCode: 'Sellise koodiga mängu ei ole.',
    few: 'Vaja on vähemalt kolme mängijat.',
  },
  homeAria: 'KHE.ee avaleht',
  languageLabel: 'Keel',
  footer: { label: 'Lehe lingid', code: 'Kood GitHubis', privacy: 'Privaatsus', hosting: 'Töötab koduserveris Eestis' },
}

const en: Strings = {
  title: 'Talk Your Way Out',
  appTitle: 'AI Adventure',
  intro: 'You think up a plan. The shadow on the wall decides whether it saves you.', // design-lint-allow shadow: the judge is one
  everyonesPhone: 'A phone each',
  onePhone: 'One phone, passed round',
  joinWithCode: 'I have a code',
  thisIsTv: 'This screen is the TV',
  judgeNote: 'For three to six people. An AI writes what the judge says. Names and everything you write are sent to it.',
  carryOn: (code) => `Back to game ${code}`,
  code: 'Game code',
  yourName: 'Your name',
  playerName: "Player's name",
  whatHappened: 'What happened?',
  whatName: 'What do people call you?',
  join: 'Join',
  back: 'Back',
  codeOnScreen: 'The code is on the TV, or on the phone that started the game.',
  lobby: "Who's playing?",
  tvOpen: 'On your phone, open games.khe.ee/adventure and type the code',
  tvWaiting: 'Waiting for the first player.',
  addPlayer: 'Add a player',
  addToPhone: 'Add another player to this phone',
  remove: (name) => `Remove ${name}`,
  watching: (n) => (n === 1 ? 'One screen is watching.' : `${n} screens are watching.`),
  sendAway: 'Remove',
  kids: 'Children are playing',
  kidsOff: 'The judges get a sharper tongue. Is everyone playing an adult?',
  kidsOffYes: "Yes, we're all adults",
  kidsNote: 'Use first names only, no surnames or addresses.',
  start: 'Start the game',
  needMore: 'You need at least three players.',
  alreadyOn: 'This game has already started',
  watch: 'Just watch',
  youRescue: "It's up to you",
  rescues: (name) => `It's up to ${name}`,
  judgeTonight: {
    granny: 'A strict granny decides. She likes good manners and clean dishes.',
    pirate: 'An old pirate decides. He likes courage and big words.',
    official: 'A tired official decides. He likes order and short stories.',
    child: 'A six-year-old decides. She likes animals and ice cream.',
  },
  judgeName: { granny: 'Granny', pirate: 'The pirate', official: 'The official', child: 'The six-year-old' },
  twistersThink: 'Meanwhile, you secretly think up what goes wrong.',
  startThinking: 'Let me think',
  startThinkingName: (name) => `${name} starts thinking`,
  howOut: 'How do you get out of this?',
  howOutName: (name) => `${name}, how do you get out of this?`,
  planHint: 'A sentence or two. Everyone will see it soon.',
  planHintTable: 'Say your plan out loud, then write down a short version.',
  planReady: "That's my plan",
  whatWrong: 'What goes wrong?',
  twistHint: (name) => `${name} can't see this yet. The judge will pick one.`,
  twistHintTable: 'The others take turns. Write down the one that got the biggest laugh.',
  twistWho: 'Whose idea was it?',
  sendSecret: 'Send secretly',
  toBets: 'Go on',
  thinksPlan: (name) => `${name} is thinking up a plan`,
  othersWrite: 'The others are secretly writing what goes wrong.',
  waiting: 'Waiting for the others',
  change: 'Change my answer',
  picking: (judge) => `${judge} is choosing what goes wrong`,
  whatNow: 'What now?',
  answerHint: 'One sentence to talk your way out.',
  send: 'Send',
  tvAnswer: (name) => `${name} is looking for a way out. The others are betting.`,
  willEscape: (name) => `Will ${name} get out of it?`,
  betHint: 'Move your pawn to one side. The others see it only when everyone is ready.',
  betHintTable: 'Everyone taps their own pawn until it is on the right side.',
  escapes: 'Yes',
  fails: 'No',
  ready: 'Ready',
  betsOn: 'The bets are on the table',
  hear: 'Hear the verdict',
  thinks: (judge) => `${judge} is thinking`,
  saved: 'Off the hook!',
  lost: 'No luck this time!',
  points: (n) => `+${n}`,
  noPoints: 'No points this time.',
  why: { rescue: 'Your plan worked.', twist: 'The judge picked your twist.', bet: 'Your bet was right.' },
  next: 'Next trouble',
  toEnd: 'Who won?',
  won: (names) => `${names} won!`,
  best: (name) => `The best twist of the night came from ${name}:`,
  again: 'New game',
  handTo: (name) => `Pass the phone to ${name}`,
  dontPeek: 'Nobody else looks.',
  iAm: (name) => `I'm ${name}`,
  seconds: (n) => (n === 1 ? '1 second' : `${n} seconds`),
  away: 'away',
  reconnecting: 'Lost the connection. Looking for it again.',
  gone: 'This game is over',
  goneNote: 'A game disappears when nobody has played it for two hours, or when the server was updated.',
  home: 'Back to the start',
  offline: 'You are offline. You can play once the connection is back.',
  leaveGame: 'Leave the game',
  leaveSure: 'Leave the game? The others can play on.',
  stay: 'Keep playing',
  refusals: {
    full: 'This game has no more places.',
    busy: 'Too many games are on right now. Try again in a little while.',
    guesses: 'Too many wrong codes. Try again in an hour.',
    started: 'This game has already started.',
    empty: 'Write something first.',
    long: 'That is too long.',
    taken: 'There is already a player with that name.',
    blocked: "This can't be shown to the others. Try other words.",
    unchecked: "The text check didn't answer. Send it again.",
    offline: 'No connection. Try again.',
    gone: 'This game is over.',
    noCode: 'There is no game with that code.',
    few: 'You need at least three players.',
  },
  homeAria: 'KHE.ee home page',
  languageLabel: 'Language',
  footer: { label: 'Page links', code: 'Code on GitHub', privacy: 'Privacy', hosting: 'Runs on a home server in Estonia' },
}

export const STRINGS: Record<Language, Strings> = { et, en }
export type { Strings }
