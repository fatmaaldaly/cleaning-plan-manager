import { z } from "zod";

/** Expo push service: https://docs.expo.dev/push-notifications/sending-notifications/ */
export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo accepts at most 100 messages per request. */
export const EXPO_PUSH_BATCH = 100;

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  sound?: "default";
  channelId?: string;
  priority?: "default" | "normal" | "high";
}

const ticketSchema = z.union([
  z.object({ status: z.literal("ok"), id: z.string() }),
  z.object({
    status: z.literal("error"),
    message: z.string(),
    details: z.object({ error: z.string().optional() }).optional(),
  }),
]);
const responseSchema = z.object({ data: z.array(ticketSchema) });

export type PushTicket = z.infer<typeof ticketSchema>;

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

/** Sends the messages in batches; returns one ticket per message, in order. */
export async function sendExpoPush(
  messages: readonly PushMessage[],
  options: { fetch: FetchLike; accessToken?: string },
): Promise<PushTicket[]> {
  const tickets: PushTicket[] = [];
  for (let start = 0; start < messages.length; start += EXPO_PUSH_BATCH) {
    const batch = messages.slice(start, start + EXPO_PUSH_BATCH);
    const response = await options.fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(options.accessToken === undefined ? {} : { authorization: `Bearer ${options.accessToken}` }),
      },
      body: JSON.stringify(batch),
    });
    if (!response.ok) throw new Error(`Expo push service responded ${response.status}`);
    tickets.push(...responseSchema.parse(await response.json()).data);
  }
  return tickets;
}

/** Tokens Expo says are no longer valid (app uninstalled, notifications revoked): stop using them. */
export function deadTokens(messages: readonly PushMessage[], tickets: readonly PushTicket[]): string[] {
  return tickets.flatMap((ticket, index) => {
    const message = messages[index];
    return ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered" && message !== undefined
      ? [message.to]
      : [];
  });
}
