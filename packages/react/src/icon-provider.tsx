import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { Surface } from '@bgd-labs/icons'
import { DEFAULT_CATALOGUE_BASE_URL } from './generated/catalogue-url'

export interface IconContextValue {
  enableFallback?: boolean
  /**
   * Root of a published `@bgd-labs/icons` catalogue: `manifest.json` plus
   * the `{tokens,chains,brands}/*.svg` files. Defaults to jsDelivr, ranged
   * to the installed package's major version.
   */
  baseUrl?: string
  /**
   * The background icons sit on. On `dark`, icons whose outer edge would
   * disappear get a faint hairline. An `<Icon surface>` prop overrides it.
   */
  surface?: Surface
}

// The context always holds a fully-resolved value: this default is
// complete and IconProvider always constructs a complete value, so the
// stored shape is Required<IconContextValue>. The public IconContextValue
// (with optionals) stays the provider-props type.
const IconContext = createContext<Required<IconContextValue>>({
  enableFallback: false,
  baseUrl: DEFAULT_CATALOGUE_BASE_URL,
  surface: 'light',
})

export function IconProvider({
  children,
  enableFallback = false,
  baseUrl = DEFAULT_CATALOGUE_BASE_URL,
  surface = 'light',
}: IconContextValue & { children: ReactNode }) {
  const value = useMemo(
    () => ({ enableFallback, baseUrl, surface }),
    [enableFallback, baseUrl, surface],
  )

  return <IconContext.Provider value={value}>{children}</IconContext.Provider>
}

export function useIconConfig(): Required<IconContextValue> {
  // The context value is already fully resolved (see IconContext), so this
  // returns it directly — no per-render re-defaulting/allocation.
  return useContext(IconContext)
}
