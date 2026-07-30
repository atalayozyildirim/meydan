import { EventEmitter } from "node:events";

export type StudioRealtimeEvent =
  | {
      type: "studio:stream-event";
      creatorId: string;
      platform?: string;
      hasLinks?: boolean;
      giveawayChanged?: boolean;
      quizChanged?: boolean;
      createdAt: string;
    }
  | {
      type: "studio:quiz-event";
      creatorId: string;
      platform?: string;
      quiz?: unknown;
      createdAt: string;
    };

const globalStudioBus = globalThis as typeof globalThis & {
  __meydanStudioBus?: EventEmitter;
};

export const studioRealtimeBus =
  globalStudioBus.__meydanStudioBus ?? new EventEmitter();

globalStudioBus.__meydanStudioBus = studioRealtimeBus;

export function emitStudioEvent(event: StudioRealtimeEvent) {
  studioRealtimeBus.emit("studio-event", event);
}
