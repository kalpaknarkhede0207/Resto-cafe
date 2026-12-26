import { EventEmitter } from "events";
import { getRedisClient, getRedisSubscriber, isRedisEnabled } from "./redis";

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
  restaurantId: string;
  at: string;
  origin?: string;
}

const REDIS_CHANNEL = "ros:events";
const INSTANCE_ID = `inst-${Math.random().toString(36).slice(2, 10)}`;

class LiveEventBus {
  private emitter = new EventEmitter();
  private subscriberBound = false;

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  private ensureRedisSubscription() {
    if (this.subscriberBound || !isRedisEnabled()) return;
    const sub = getRedisSubscriber();
    if (!sub) return;
    this.subscriberBound = true;

    sub.connect().catch(() => {});
    sub.subscribe(REDIS_CHANNEL).catch((err) => {
      console.warn("[events] Redis subscribe failed:", err?.message || err);
      this.subscriberBound = false;
    });
    sub.on("message", (channel, raw) => {
      if (channel !== REDIS_CHANNEL) return;
      try {
        const parsed = JSON.parse(raw) as LiveEventPayload;
        if (parsed.origin === INSTANCE_ID) return; // already delivered locally
        this.emitter.emit("event", parsed);
      } catch {
        // ignore malformed pub/sub message
      }
    });
  }

  emit(type: LiveEventType, data?: unknown, restaurantId = "default") {
    const payload: LiveEventPayload = {
      type,
      data,
      restaurantId,
      at: new Date().toISOString(),
      origin: INSTANCE_ID,
    };
    this.emitter.emit("event", payload);

    if (isRedisEnabled()) {
      const pub = getRedisClient();
      if (pub) {
        pub.publish(REDIS_CHANNEL, JSON.stringify(payload)).catch((err) => {
          console.warn("[events] Redis publish failed:", err?.message || err);
        });
      }
    }
  }

  subscribe(listener: (payload: LiveEventPayload) => void, restaurantId?: string) {
    this.ensureRedisSubscription();
    const wrapped = (payload: LiveEventPayload) => {
      if (restaurantId && payload.restaurantId && payload.restaurantId !== restaurantId) {
        return; // strict multi-outlet isolation
      }
      listener(payload);
    };
    this.emitter.on("event", wrapped);
    return () => {
      this.emitter.off("event", wrapped);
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
