// What the engine tells the players: why an action is refused, what is wrong with a quest or a
// file. The engine returns a Message (a key and its values), never a sentence, so the app can show
// it in the players' language (src/i18n); the sentences below are the English ones, also used for
// what is not shown to the players (errors in logs, the errors sent back to an AI model).

/** What a quest's square holds, for the quest editor's refusals. */
export type Occupant = 'stairs' | 'entrance' | 'exit' | 'monster' | 'furniture' | 'rubble' | 'trap'

/** A piece of a quest, for the problems found by validateQuest; `at` is a square label. */
export type Subject =
  | { readonly kind: 'stairs' | 'exit' | 'entranceDoor' | 'exitDoor' }
  | { readonly kind: 'monster' | 'furniture' | 'rubble'; readonly at: string }

/** The kind of a file read by the app. */
export type FileKind = 'quest' | 'quest draft' | 'heroes' | 'saved game'

/** The kinds of piece that have an id in a quest. */
export type PieceKind = 'door' | 'monster' | 'furniture' | 'trap' | 'treasure'

const OCCUPANTS: Record<Occupant, string> = {
  stairs: 'the stairs',
  entrance: 'the entrance',
  exit: 'the exit',
  monster: 'a monster',
  furniture: 'furniture',
  rubble: 'rubble',
  trap: 'a trap',
}

const subject = (s: Subject): string => {
  switch (s.kind) {
    case 'stairs':
      return 'the stairs'
    case 'exit':
      return 'the exit'
    case 'entranceDoor':
      return 'the entrance door'
    case 'exitDoor':
      return 'the exit door'
    case 'monster':
      return `the monster on ${s.at}`
    case 'furniture':
      return `the furniture on ${s.at}`
    case 'rubble':
      return `the rubble on ${s.at}`
  }
}
const Subject = (s: Subject) => capitalize(subject(s))
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const PIECES: Record<PieceKind, string> = {
  door: 'doors',
  monster: 'monsters',
  furniture: 'pieces of furniture',
  trap: 'traps',
  treasure: 'treasures',
}

export const MESSAGES = {
  // The turn
  questOver: 'The quest is over',
  monstersTurn: "It is the monsters' turn",
  applyTrapFirst: "Apply the trap's effect first",
  saveDyingFirst: 'A hero at 0 body points must be saved first, or die',
  enterFirst: 'The hero must enter the dungeon first',
  notEnteredYet: 'The hero has not entered the dungeon yet',
  finishMovementFirst: 'Finish the movement first',
  alreadyActed: 'This hero has already acted this turn',

  // Movement
  movementInProgress: 'A movement is already in progress',
  alreadyMoved: 'This hero has already moved this turn',
  movementPointsWhole: 'Movement points must be a positive whole number',
  monsterInEntrance: 'A monster stands inside the entrance door: the hero cannot come in yet',
  heroInEntrance: 'A hero stands inside the entrance door: coming in needs at least 2 movement points',
  startMovementFirst: 'Start a movement first',
  noMovementPoints: 'No movement points left',
  noDiagonals: 'Heroes move one square at a time, without diagonals',
  outsideBoard: 'Outside the board',
  wallInTheWay: 'A wall or a closed door is in the way',
  squareBlocked: 'The square is blocked',
  furnitureInTheWay: 'Furniture is in the way',
  noThroughMonsters: 'Heroes cannot move through monsters',
  noStepsToMoveOn: 'The hero has no steps left to move on from there',
  noMovement: 'No movement in progress',
  noStopOnTeammate: 'Heroes can move through teammates but cannot stop on their square',
  noStopOnMonster: 'The hero can move through monsters but cannot stop on their square',
  noStopInRubble: 'The hero can move through rubble but cannot stop inside it',
  noTrapToJump: 'There is no trap to jump here',

  // Doors, notes, objective, leaving
  unknownDoor: 'Unknown door',
  doorNotDiscovered: 'This door has not been discovered',
  doorAlreadyOpen: 'This door is already open',
  standNextToDoor: 'The hero must stand next to the door',
  unknownNote: 'Unknown note',
  noteAlreadyRead: 'This note has already been read',
  objectiveAlreadyAchieved: 'The objective is already achieved',
  objectiveSeenByApp: 'The app sees when this objective is achieved',
  achieveObjectiveFirst: 'Achieve the objective before leaving through the exit',
  standOnExit: 'The hero must stand on the exit or the entrance',

  // Monsters and traps
  noMonsterActing: 'No monster is acting',
  rollWakeFirst: 'Roll to see whether the sleeping monster wakes up first',
  damageWhole: 'Damage must be zero or a positive whole number',
  monsterAttacksNobody: 'This monster attacks nobody',
  noTrapToResolve: 'No trap to resolve',
  chooseBlockExit: 'Choose where the hero steps out of the falling block',
  cannotStepOutThere: 'The hero cannot step out there',
  noMoveAfterTrap: 'The hero does not move after this trap',
  noMonsterAsleep: 'No monster is asleep here',
  noSuchMonster: 'There is no such monster to remove',

  // Attacks and spells
  cannotAttackMonster: 'The hero cannot attack this monster',
  cannotAttackWithWeapon: 'The hero cannot attack this monster with this weapon',
  chooseWeapon: 'Choose the weapon to attack with',
  noSuchSpell: 'The hero does not have this spell',
  spellAlreadyCast: 'This spell has already been cast in this quest',
  notInLineOfFire: 'The target is not in line of fire',
  spellDealsNoDamage: 'This spell deals no damage',
  healAfterActing: 'A hero who has already acted this turn cannot cast a healing spell',
  dyingHealsOnlySelf: 'The dying hero can only cast a healing spell on themself',

  // Potions and items
  onlyLivingDrinks: 'Only a living hero in the dungeon can drink a potion',
  notCarried: 'The hero does not carry this item',
  notAPotion: 'This item is not a potion',
  onlyDyingActs: 'Only the dying hero can act now',
  onlyHealingSaves: 'Only a healing potion can save the hero',
  enterHealed: 'Enter the body points healed, rolled with the dice',
  potionDoesNotHeal: 'This potion does not heal',
  drinkInOwnTurn: "This potion is drunk in the hero's own turn, before the action",
  alreadyTwoAttacks: 'This hero already has two attacks this turn',
  giveRules: 'Items go to an adjacent hero, and neither hero may be next to a monster',
  noHeroDying: 'No hero is dying',
  sameAreaAsItems: "The hero must be in the same room or corridor as the fallen hero's items",

  // Searches
  searchMonsterInSight: 'Heroes cannot search while a monster is in sight',
  inPitTreasure: 'The hero is in a pit: climb out to search for treasure',
  inPitSecretDoors: 'The hero is in a pit: climb out to search for secret doors',
  treasureOnlyInRooms: 'Treasure can only be searched for in rooms',
  treasureMonsterInRoom: 'Heroes cannot search for treasure while a monster is in the room',
  alreadySearchedTreasure: 'This hero has already searched this room for treasure',
  alreadySearchedTraps: 'This hero has already searched here for traps',
  alreadySearchedDoors: 'This hero has already searched here for secret doors',
  noHearth: 'The hero cannot heal by the hearth here',
  noCardByHearth: 'No treasure card is drawn when healing by the hearth',
  onlyOneCard: 'Only one treasure card is drawn here',
  noCardHere: 'No treasure card is drawn here',
  drawCard: 'Draw a treasure card and enter what it is',
  enterGold: 'Enter the gold amount',
  enterItemName: 'Enter the name of the item',
  cannotReachTrap: 'The hero cannot reach this trap',
  /** `tool` is the rules pack's name of the item. */
  needsToolKit: (v: { tool: string }) => `Only heroes with a ${v.tool.toLowerCase()} can try to disarm traps`,

  // The party
  chooseAtLeastOne: 'Choose at least one hero',
  atMostHeroes: (v: { count: number }) => `At most ${v.count} heroes can start this quest`,
  heroOnce: 'A hero can be chosen only once',
  unknownClass: (v: { id: string }) => `Unknown hero class: ${v.id}`,
  differentClasses: 'Each hero must have a different class',
  castsNoSpells: (v: { name: string }) => `The ${v.name} casts no spells`,
  needsElements: (v: { name: string; count: number }) => `The ${v.name} needs ${v.count} spell element${v.count > 1 ? 's' : ''}`,
  unknownElement: (v: { element: string }) => `Unknown spell element: ${v.element}`,
  shareElement: (v: { element: string }) => `Two heroes cannot share the ${v.element} spells`,

  // The quest editor
  largeAcrossWall: 'A large monster cannot stand across a wall',
  trapAlreadyHere: 'There is already a trap here',
  occupiedHere: (v: { what: Occupant }) => `There is ${OCCUPANTS[v.what]} here`,
  occupiedInTheWay: (v: { what: Occupant }) => `There is ${OCCUPANTS[v.what]} in the way`,
  furnitureOneRoom: 'Furniture must stand inside one room',
  alreadyTrapped: 'This furniture is already trapped',
  heroesComeHere: 'The heroes come in or leave here',
  stairsCannotCrossWall: 'The stairs cannot cross a wall',
  entranceExitOverlap: 'The entrance and the exit cannot overlap',
  edgeSquare: 'Tap a square on the edge of the board, not a corner',
  doorsOnWalls: 'Doors go on walls',
  nothingToRemove: 'Nothing to remove here',
  treasureInRoom: 'Treasure goes in a room',
  describeTreasure: 'Describe the treasure',
  goldWhole: 'Gold must be zero or a positive whole number',
  pickNoteFirst: 'Pick a note first',
  noteNeedsSquare: 'A note needs at least one square: delete the note instead',

  // Problems of a quest (validateQuest)
  sharedId: (v: { kind: PieceKind; id: string }) => `Two of the quest's ${PIECES[v.kind]} share the id ${v.id}`,
  isOutside: (v: { what: Subject }) => `${Subject(v.what)} is outside the board`,
  overlaps: (v: { what: Subject; other: Subject; at: string }) => `${Subject(v.what)} overlaps ${subject(v.other)} on ${v.at}`,
  needsTitle: 'The quest needs a title',
  stairsCrossWall: 'The stairs cross a wall',
  exitCrossesWall: 'The exit crosses a wall',
  notOnEdge: (v: { what: Subject }) => `${Subject(v.what)} must be on the edge of the board`,
  unknownType: (v: { what: Subject; type: string }) => `${Subject(v.what)} is of unknown type "${v.type}"`,
  takesTwoSquares: (v: { what: Subject }) => `${Subject(v.what)} must take two squares`,
  takesOneSquare: (v: { what: Subject }) => `${Subject(v.what)} takes only one square`,
  twoSquaresInLine: (v: { what: Subject }) => `${Subject(v.what)} must take two squares in a line`,
  acrossWall: (v: { what: Subject }) => `${Subject(v.what)} stands across a wall`,
  furnitureSize: (v: { what: Subject; width: number; height: number }) => `${Subject(v.what)} must be ${v.width}×${v.height}, like the piece`,
  impossibleSize: (v: { what: Subject }) => `${Subject(v.what)} has an impossible size`,
  notInOneRoom: (v: { what: Subject }) => `${Subject(v.what)} is not inside one room`,
  unknownTrapType: (v: { id: string; type: string }) => `Trap ${v.id} is of unknown type "${v.type}"`,
  trapPlace: (v: { id: string }) => `Trap ${v.id} must be either on a square or in a piece of furniture`,
  trapOutside: (v: { at: string }) => `The trap on ${v.at} is outside the board`,
  twoTraps: (v: { at: string }) => `Two traps on ${v.at}`,
  trapUnder: (v: { at: string; other: Subject }) => `The trap on ${v.at} is under ${subject(v.other)}`,
  unknownTrapFurniture: (v: { id: string; furniture: string }) => `Trap ${v.id} is in unknown furniture ${v.furniture}`,
  furnitureTwoTraps: (v: { at: string }) => `The furniture on ${v.at} has two traps`,
  treasureNotInRoom: (v: { description: string }) => `Treasure "${v.description}" is not in a room`,
  treasureNoDescription: 'A treasure has no description',
  wanderingMissing: 'The wandering monster is missing',
  wanderingUnknown: (v: { type: string }) => `The wandering monster is of unknown type "${v.type}"`,
  wanderingLarge: 'The wandering monster cannot be a large monster',
  doorOutside: (v: { id: string }) => `Door ${v.id} is outside the board`,
  doorNotAdjacent: (v: { door: string }) => `The door ${v.door} must connect two adjacent squares`,
  doorNotOnWall: (v: { door: string }) => `The door ${v.door} is not on a wall`,
  twoDoors: (v: { door: string }) => `Two doors on the wall ${v.door}`,
  needsObjective: 'The quest needs an objective',
  describeObjective: 'Describe the objective',
  objectiveTreasureGone: 'The treasure of the objective is no longer in the quest',
  sameTreasureName: (v: { description: string }) =>
    `Another treasure is also called "${v.description}": give the treasure of the objective its own description`,
  ordinaryItem: (v: { description: string }) => `"${v.description}" is an ordinary item: give the treasure of the objective its own description`,
  objectiveMonsterGone: 'The monster of the objective is no longer in the quest',
  rewardWhole: 'The reward must be zero or a positive whole number',
  noteNoText: (v: { letter: string }) => `Note ${v.letter} has no text`,
  noteNeedsSquares: (v: { letter: string }) => `Note ${v.letter} needs squares on the board`,

  // Files
  notAFile: (v: { what: FileKind }) => `The file is not a ${v.what} file`,
  newerVersion: (v: { what: FileKind }) => `The ${v.what} was saved by a newer version of the app`,
  /** `detail` says what does not read, in English: it names the fields of the file. */
  damagedFile: (v: { what: FileKind; detail?: string }) => `The ${v.what} file is damaged${v.detail ? `: ${v.detail}` : ''}`,
  gameOtherBoard: 'The saved game was played on a board this app does not have',
  gameCannotResume: 'The saved game cannot be resumed by this version of the app',
}

export type Messages = typeof MESSAGES
export type MessageKey = keyof Messages
type MessageValues<K extends MessageKey> = Messages[K] extends (values: infer V) => string ? V : never
/** The values a message needs: none for a fixed sentence. */
export type MessageArgs<K extends MessageKey> = Messages[K] extends string ? [] : [values: MessageValues<K>]

export interface Message {
  readonly key: MessageKey
  readonly values?: object
}

export function msg<K extends MessageKey>(key: K, ...args: MessageArgs<K>): Message {
  const [values] = args as readonly (object | undefined)[]
  return values === undefined ? { key } : { key, values }
}

/** The sentence of a message in the language of `texts` (a catalogue with the same keys as MESSAGES). */
export function messageText(texts: Messages, message: Message): string {
  // The key and its values were checked together by msg().
  const text = texts[message.key] as string | ((values: object) => string)
  return typeof text === 'string' ? text : text(message.values ?? {})
}

export function english(message: Message): string
export function english(message: Message | null): string | null
export function english(message: Message | null): string | null {
  return message && messageText(MESSAGES, message)
}
