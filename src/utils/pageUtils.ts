/**
 * Utility functions for comic page content
 * Centralized logic to avoid duplication between components
 */

import { chapters } from '../content.js';

export function getPageTitle(chapter: any, page: number): string {
  // Special titles for Bard's Quest first 

  if (chapter?.id === 1) {
    if (page === 1) return "Bard's Quest";
    if (page === 2) return "Attach a Name";
    if (page === 3) return "R Find the Boy";
    if (page === 3) return "Device whats Going On";
    if (page === 4) return "Inspect Further";
    if (page === 5) return "Try to Get It to Work Again";
    if (page === 6) return "It's Going to Crash Again, Isn't It...";
    if (page === 7) return "Be Anyone Else";
    if (page === 8) return "Inspect New Character";
    if (page === 9) return "Be Opal";
    if (page === 10) return "Listen to the End of the Speech";
    if (page === 11) return "Observe All other Characters";
    if (page === 12) return "Switch Characters";
    if (page === 13) return "Make it Stop Switch back";
    if (page === 14) return "Be Alexis";
    if (page === 15) return "Fight the Black King";
    if (page === 16) return "Be Austine";
    if (page === 17) return "Fight the Black Queen";
    if (page === 18) return "End of Chapter 1";
    
    // Add more special titles as needed
  }

  // Default titles for other pages
  const verbs = [
    'Examine',
    'Deploy',
    'Converse',
    'Investigate',
    'Acquire',
    'Combine',
    'Confront',
    'Consult',
  ];
  const subjects = [
    'Widget',
    'Terminal',
    'Memo',
    'Artifact',
    'Instrument',
    'Contraption',
    'Console',
    'Cache',
  ];

  // Use safe numeric values in case chapter fields are missing or unexpected
  const chapterId = typeof chapter?.id === 'number' ? chapter.id : 0;
  const bookId = typeof chapter?.bookId === 'number' ? chapter.bookId : 0;

  const v = verbs[Math.abs(chapterId + page) % verbs.length];
  const s = subjects[Math.abs(bookId + page) % subjects.length];
  return `${v} ${s}.`;
}

export function getImageSrc(page: number): string {
  // Generate image source based on page number (cycling through placeholder images)
  const idx = (((page - 1) % 3) + 3) % 3 + 1; // safe modulo for negative or zero pages
  return `/placeholder/page-${idx}.svg`;
}

export function getNextPage(chapter: any, currentPage: number): number | null {
  const total = typeof chapter?.totalPages === 'number' ? chapter.totalPages : null;
  if (total === null) return null;
  return currentPage < total ? currentPage + 1 : null;
}

// Link to the page before this one in reading order; page 1 goes to the last page of the previous chapter.
export function getPrevHref(chapter: any, currentPage: number): string | null {
  if (currentPage > 1) return `/read/${chapter.id}/${currentPage - 1}`;
  const prev = chapters.find((c) => c.id === chapter.id - 1);
  return prev ? `/read/${prev.id}/${prev.totalPages}` : null;
}

// Game configuration for specific pages
export interface GameConfig {
  gameType: string;
  seed?: number;
  width?: number;
  height?: number;
  // Additional optional settings can be added here
}

export function getGameConfig(chapter: any, page: number): GameConfig | null {
  // Map of "chapterId-page" => GameConfig
  const gamePages: Record<string, GameConfig> = {
    // Chapter 1, Page 12 - Switch Character Game
    '1-12': {
      gameType: 'switch',
      seed: 42, // Fixed seed for consistent experience
      width: 800,
      height: 600,
    },

    // Example additional game entry (commented out)
    // '1-15': {
    //   gameType: 'puzzle-game',
    //   seed: 123,
    //   width: 600,
    //   height: 400,
    // },
  };

  const chapterId = typeof chapter?.id === 'number' ? chapter.id : null;
  if (chapterId === null) return null;

  const key = `${chapterId}-${page}`;
  return gamePages[key] ?? null;
}

export function shouldShowGame(chapter: any, page: number): boolean {
  return getGameConfig(chapter, page) !== null;
}