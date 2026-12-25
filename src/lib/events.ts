import { EventEmitter } from "events";

export type LiveEventType =
  | "order:created"
  | "order:updated"
  | "order:delivered"
  | "queue:updated"
  | "table:updated"
  | "waiter:created"
  | "waiter:updated"
  | "offer:updated"
  | "rating:created"
  | "settings:updated"
  | "menu:updated"
  | "customer:updated"
  | "accounting:updated";

export interface LiveEventPayload {
  type: LiveEventType;
  data?: unknown;
  at: string;
}

class LiveEventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  emit(type: LiveEventType, data?: unknown) {
    const payload: LiveEventPayload = {
      type,
      data,
      at: new Date().toISOString(),
    };
    this.emitter.emit("event", payload);
  }

  subscribe(listener: (payload: LiveEventPayload) => void) {
    this.emitter.on("event", listener);
    return () => {
      this.emitter.off("event", listener);
    };
  }
}

const globalForBus = globalThis as unknown as {
  liveEventBus: LiveEventBus | undefined;
};

export const liveBus = globalForBus.liveEventBus ?? new LiveEventBus();
if (process.env.NODE_ENV !== "production") {
  globalForBus.liveEventBus = liveBus;
}
