// The data the plugin consumes: one JSON file holding every asset. Built from
// the catalogue by `pnpm figma:bundle`, validated again at the plugin
// boundary because the file is picked by hand.

export type MirrorIconType = 'token' | 'chain' | 'brand'

export interface MirrorIcon {
  type: MirrorIconType
  id: string
  name: string
  symbol?: string
  chainId?: number
  aliases: string[]
  brandColor?: string
  fullSvg: string
  monoSvg: string
}

export interface MirrorFrame {
  id: string
  prefixes: string[]
  fullSvg: string
  monoSvg: string
}

export interface MirrorBundle {
  schema: 1
  icons: MirrorIcon[]
  frames: MirrorFrame[]
}

interface CatalogueLike {
  tokens: Omit<MirrorIcon, 'type'>[]
  chains: Omit<MirrorIcon, 'type'>[]
  brands: Omit<MirrorIcon, 'type'>[]
  frames: MirrorFrame[]
}

const pick = (
  type: MirrorIconType,
  a: Omit<MirrorIcon, 'type'>,
): MirrorIcon => ({
  type,
  id: a.id,
  name: a.name,
  ...(a.symbol !== undefined && { symbol: a.symbol }),
  ...(a.chainId !== undefined && { chainId: a.chainId }),
  aliases: a.aliases,
  ...(a.brandColor !== undefined && { brandColor: a.brandColor }),
  fullSvg: a.fullSvg,
  monoSvg: a.monoSvg,
})

export function buildBundle(cat: CatalogueLike): MirrorBundle {
  return {
    schema: 1,
    icons: [
      ...cat.tokens.map((a) => pick('token', a)),
      ...cat.chains.map((a) => pick('chain', a)),
      ...cat.brands.map((a) => pick('brand', a)),
    ],
    frames: cat.frames.map((f) => ({
      id: f.id,
      prefixes: f.prefixes,
      fullSvg: f.fullSvg,
      monoSvg: f.monoSvg,
    })),
  }
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v !== ''
const TYPES = ['token', 'chain', 'brand']

export function parseBundle(
  raw: unknown,
): { ok: true; bundle: MirrorBundle } | { ok: false; error: string } {
  const o = raw as Partial<MirrorBundle> | null
  if (
    !o ||
    o.schema !== 1 ||
    !Array.isArray(o.icons) ||
    !Array.isArray(o.frames)
  ) {
    return { ok: false, error: 'Not a catalogue.json from `pnpm figma:bundle`' }
  }
  for (const i of o.icons) {
    if (
      !i ||
      !TYPES.includes(i.type) ||
      !isStr(i.id) ||
      !isStr(i.name) ||
      !isStr(i.fullSvg) ||
      !isStr(i.monoSvg) ||
      !Array.isArray(i.aliases)
    ) {
      return {
        ok: false,
        error: `Malformed icon entry: ${JSON.stringify(i)?.slice(0, 80)}`,
      }
    }
  }
  for (const f of o.frames) {
    if (!f || !isStr(f.id) || !isStr(f.fullSvg) || !isStr(f.monoSvg)) {
      return {
        ok: false,
        error: `Malformed frame entry: ${JSON.stringify(f)?.slice(0, 80)}`,
      }
    }
  }
  return { ok: true, bundle: o as MirrorBundle }
}
