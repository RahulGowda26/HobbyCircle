// src/services/tracker/loggers/index.ts
// FORAY Master Dedicated Activity Logger Registry
// Maps all 28 individual activities to their dedicated logging engine

import type { ActivityLoggerDefinition } from './types';
export * from './types';

import { runningLogger } from './running.logger';
import { walkingLogger } from './walking.logger';
import { badmintonLogger } from './badminton.logger';
import { tennisLogger } from './tennis.logger';
import { tableTennisLogger } from './tableTennis.logger';
import { footballLogger } from './football.logger';
import { basketballLogger } from './basketball.logger';
import { cricketLogger } from './cricket.logger';
import { volleyballLogger } from './volleyball.logger';
import { swimmingLogger } from './swimming.logger';
import { gymLogger } from './gym.logger';
import { hikingLogger } from './hiking.logger';
import { cyclingLogger } from './cycling.logger';
import { yogaLogger } from './yoga.logger';
import { climbingLogger } from './climbing.logger';
import { boxingLogger } from './boxing.logger';
import { readingLogger } from './reading.logger';
import { photographyLogger } from './photography.logger';
import { cookingLogger } from './cooking.logger';
import { paintingLogger } from './painting.logger';
import { drawingLogger } from './drawing.logger';
import { musicLogger } from './music.logger';
import { danceLogger } from './dance.logger';
import { gamingLogger } from './gaming.logger';
import { chessLogger } from './chess.logger';
import { boardGamesLogger } from './boardGames.logger';
import { codingLogger } from './coding.logger';
import { meditationLogger } from './meditation.logger';

export const ALL_ACTIVITY_LOGGERS: ActivityLoggerDefinition[] = [
  runningLogger,
  walkingLogger,
  cyclingLogger,
  hikingLogger,
  badmintonLogger,
  tennisLogger,
  tableTennisLogger,
  footballLogger,
  basketballLogger,
  cricketLogger,
  volleyballLogger,
  swimmingLogger,
  gymLogger,
  yogaLogger,
  climbingLogger,
  boxingLogger,
  readingLogger,
  photographyLogger,
  cookingLogger,
  paintingLogger,
  drawingLogger,
  musicLogger,
  danceLogger,
  gamingLogger,
  chessLogger,
  boardGamesLogger,
  codingLogger,
  meditationLogger,
];

export const ACTIVITY_LOGGER_MAP: Record<string, ActivityLoggerDefinition> = {
  // 1. Running
  running: runningLogger,
  run: runningLogger,

  // 2. Walking
  walking: walkingLogger,
  walk: walkingLogger,

  // 3. Badminton
  badminton: badmintonLogger,

  // 4. Tennis
  tennis: tennisLogger,

  // 5. Table Tennis
  table_tennis: tableTennisLogger,
  'table tennis': tableTennisLogger,
  ping_pong: tableTennisLogger,

  // 6. Football
  football: footballLogger,
  soccer: footballLogger,

  // 7. Basketball
  basketball: basketballLogger,

  // 8. Cricket
  cricket: cricketLogger,

  // 9. Volleyball
  volleyball: volleyballLogger,

  // 10. Swimming
  swimming: swimmingLogger,
  swim: swimmingLogger,

  // 11. Gym
  gym: gymLogger,
  'gym / strength': gymLogger,
  'gym / fitness': gymLogger,
  strength: gymLogger,
  gym_workout: gymLogger,
  workout: gymLogger,

  // 12. Hiking
  hiking: hikingLogger,
  hike: hikingLogger,
  trekking: hikingLogger,

  // 13. Cycling
  cycling: cyclingLogger,
  cycle: cyclingLogger,
  biking: cyclingLogger,

  // 14. Yoga
  yoga: yogaLogger,

  // 15. Climbing
  climbing: climbingLogger,
  bouldering: climbingLogger,
  'rock climbing': climbingLogger,

  // 16. Boxing / Martial Arts
  boxing: boxingLogger,
  martial_arts: boxingLogger,
  'boxing / martial arts': boxingLogger,
  muay_thai: boxingLogger,
  bjj: boxingLogger,

  // 17. Reading
  reading: readingLogger,
  books: readingLogger,

  // 18. Photography
  photography: photographyLogger,
  photos: photographyLogger,

  // 19. Cooking
  cooking: cookingLogger,
  baking: cookingLogger,
  'cooking / culinary': cookingLogger,
  culinary: cookingLogger,
  food: cookingLogger,

  // 20. Painting
  painting: paintingLogger,

  // 21. Drawing
  drawing: drawingLogger,
  sketching: drawingLogger,
  art: drawingLogger,
  'drawing / sketching': drawingLogger,

  // 22. Music
  music: musicLogger,
  'music practice': musicLogger,
  music_practice: musicLogger,

  // 23. Dance
  dance: danceLogger,
  dancing: danceLogger,

  // 24. Gaming
  gaming: gamingLogger,
  esports: gamingLogger,
  'gaming / esports': gamingLogger,

  // 25. Chess
  chess: chessLogger,

  // 26. Board Games
  board_games: boardGamesLogger,
  'board games': boardGamesLogger,
  tabletop: boardGamesLogger,

  // 27. Coding
  coding: codingLogger,
  programming: codingLogger,
  'coding & development': codingLogger,
  'programming projects': codingLogger,

  // 28. Meditation
  meditation: meditationLogger,
  mindfulness: meditationLogger,
  'meditation & breathwork': meditationLogger,
};

/**
 * Resolves any activity name, ID, or search alias to its dedicated individual logger
 */
export function getActivityLogger(idOrName?: string | null): ActivityLoggerDefinition {
  if (!idOrName) return runningLogger;
  const key = idOrName.toLowerCase().trim();

  if (ACTIVITY_LOGGER_MAP[key]) {
    return ACTIVITY_LOGGER_MAP[key];
  }

  // Substring search across keys
  for (const [k, logger] of Object.entries(ACTIVITY_LOGGER_MAP)) {
    if (key.includes(k) || k.includes(key)) {
      return logger;
    }
  }

  return runningLogger;
}

