/// <reference types="vite/client" />

declare module 'virtual:game-catalog' {
  import type { GameDefinition } from './types/game';
  const catalog: GameDefinition[];
  export default catalog;
}
