import { z } from "zod";

/** An Expo push token as expo-notifications returns it, e.g. "ExponentPushToken[xxxx]". */
export const expoPushTokenSchema = z
  .string()
  .trim()
  .max(256)
  .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, "Not an Expo push token");

export const registerPushTokenSchema = z.object({
  token: expoPushTokenSchema,
  platform: z.enum(["ios", "android"]),
});

export const removePushTokenSchema = z.object({ token: expoPushTokenSchema });

export const pushTokenResponseSchema = z.object({ registered: z.boolean() });
