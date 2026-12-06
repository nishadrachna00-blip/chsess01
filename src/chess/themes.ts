import type { BoardTheme, BoardThemeId } from '../types/chess';

export const BOARD_THEMES: Record<BoardThemeId, BoardTheme> = {
  // Matches the user's crisp Sky Blue & Ice board reference screenshot
  sky: {
    id: 'sky',
    name: 'Sky Blue',
    light: '#eef3f9',
    dark: '#5591e6',
    coordLight: '#4b7fd1',
    coordDark: '#eef3f9',
    lastMoveLight: '#d3e5ff',
    lastMoveDark: '#3c78d8',
    selected: 'rgba(255, 226, 92, 0.65)',
  },
  // Classic Chess.com Tournament Green
  green: {
    id: 'green',
    name: 'Tournament Green',
    light: '#eeeed2',
    dark: '#769656',
    coordLight: '#769656',
    coordDark: '#eeeed2',
    lastMoveLight: '#f6f669',
    lastMoveDark: '#baca2b',
    selected: 'rgba(246, 246, 105, 0.75)',
  },
  // Warm Tournament Walnut
  walnut: {
    id: 'walnut',
    name: 'Walnut Wood',
    light: '#f0d9b5',
    dark: '#b58863',
    coordLight: '#b58863',
    coordDark: '#f0d9b5',
    lastMoveLight: '#f7ec74',
    lastMoveDark: '#dac34b',
    selected: 'rgba(247, 236, 116, 0.72)',
  },
  // Modern Slate
  slate: {
    id: 'slate',
    name: 'Slate Studio',
    light: '#e5e9ef',
    dark: '#7b8fa6',
    coordLight: '#60758e',
    coordDark: '#e5e9ef',
    lastMoveLight: '#d4e2f2',
    lastMoveDark: '#5b7699',
    selected: 'rgba(250, 204, 21, 0.55)',
  },
};

export const BOARD_THEME_LIST: BoardTheme[] = [
  BOARD_THEMES.sky,
  BOARD_THEMES.green,
  BOARD_THEMES.walnut,
  BOARD_THEMES.slate,
];
