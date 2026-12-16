import { prisma } from "@/lib/prisma";

const SETTING_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let cachedSetting: any | undefined = undefined;
let cachedAt = 0;

export const SCHOOL_SETTING_SELECT = {
  id: true,
  name: true,
  nameUpper: true,
  urduName: true,
  emis: true,
  principal: true,
  address: true,
  urduAddress: true,
  logo: true,
  sign: true,
  feeReminderTemplate: true,
  reminderSentLog: true,
  updatedAt: true,
} as const;

export async function getCachedSchoolSetting() {
  const now = Date.now();
  if (cachedSetting !== undefined && now - cachedAt < SETTING_CACHE_TTL_MS) {
    return cachedSetting;
  }

  const setting = await prisma.schoolSetting.findFirst({
    select: SCHOOL_SETTING_SELECT,
  });
  cachedSetting = setting;
  cachedAt = now;
  return setting;
}

export function setCachedSchoolSetting(setting: any) {
  cachedSetting = setting;
  cachedAt = Date.now();
}

export function invalidateSchoolSettingCache() {
  cachedSetting = undefined;
  cachedAt = 0;
}
