/** The modifier people press for ⌘K / Ctrl K. Client-only app, so reading
 *  the platform at module load is safe. */
const platform =
  (navigator as Navigator & { userAgentData?: { platform: string } })
    .userAgentData?.platform ?? navigator.userAgent
export const MOD_KEY = /mac|iphone|ipad/i.test(platform) ? '⌘' : 'Ctrl '
