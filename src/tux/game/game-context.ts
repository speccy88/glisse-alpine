// Adapted from TuxRacer.js on 2026-12-23. Mutable context links native simulation to the new renderer.
import type { Player } from './player.ts'
import type { Course } from './course/course.ts'
import type { Items } from './items/items.ts'
import type { Control } from './control.ts'
import { GameState } from './game-state.ts'
export const GameContext = {} as {
  state: GameState; player: Player; control: Control; items: Items; course: Course;
  courseConfig: {width:number; playWidth:number; length:number; startX:number; startY:number; finishBrake:number};
  soundPlayer:{playSound:(event:string)=>void};
}
