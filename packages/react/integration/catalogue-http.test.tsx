// @vitest-environment jsdom
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Icon, IconProvider } from '../src/index'

// Serves the REAL generated packages/core/catalogue directory over HTTP, the
// way jsDelivr serves the npm tarball, and adds one icon the installed
// package does not ship. Proves manifest + SVG fetching, decoding and
// rendering work end to end with the real codec and real fetch.
const CATALOGUE_DIR = resolve(__dirname, '../../core/catalogue/v1')
const NEW_ID = 'zz-unreleased-token'
const US = '\x1F'
const RS = '\x1E'

const requests: string[] = []
let server: Server
let baseUrl: string

function servedManifest(): string {
  const real = JSON.parse(
    readFileSync(resolve(CATALOGUE_DIR, 'manifest.json'), 'utf-8'),
  ) as {
    meta: Record<string, string>
    aliases: Record<string, string>
  }
  real.meta.token += `${RS}${NEW_ID}${US}Unreleased Token`
  real.aliases.token += `${RS}${NEW_ID}${US}zzu`
  return JSON.stringify(real)
}

beforeAll(async () => {
  const manifest = servedManifest()
  const ethFull = readFileSync(
    resolve(CATALOGUE_DIR, 'tokens/eth_full.svg'),
    'utf-8',
  )
  server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '').split('?')[0])
    requests.push(path)
    if (path === '/catalogue/manifest.json') {
      res.setHeader('content-type', 'application/json')
      res.end(manifest)
    } else if (path === `/catalogue/tokens/${NEW_ID}_full.svg`) {
      res.setHeader('content-type', 'image/svg+xml')
      res.end(ethFull)
    } else {
      res.statusCode = 404
      res.end('not found')
    }
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const address = server.address()
  if (address === null || typeof address === 'string')
    throw new Error('no port')
  baseUrl = `http://127.0.0.1:${address.port}/catalogue`
})

afterAll(async () => {
  await new Promise<void>((ok) => server.close(() => ok()))
})

describe('catalogue fallback over a real HTTP server', () => {
  it('renders an icon the installed package does not ship, via its alias', async () => {
    const { container } = render(
      <IconProvider enableFallback baseUrl={baseUrl}>
        <Icon value="ZZU" />
      </IconProvider>,
    )

    await waitFor(
      () =>
        expect(
          container.querySelector('svg[aria-label="Unreleased Token"]'),
        ).not.toBeNull(),
      { timeout: 5000 },
    )
    expect(requests).toEqual([
      '/catalogue/manifest.json',
      `/catalogue/tokens/${NEW_ID}_full.svg`,
    ])
  })

  it('a value the catalogue does not know makes no SVG request', async () => {
    requests.length = 0
    const { container } = render(
      <IconProvider enableFallback baseUrl={baseUrl}>
        <Icon
          value="absolutely-nothing-called-this"
          fallback={<i data-testid="fb" />}
        />
      </IconProvider>,
    )

    await waitFor(() =>
      expect(container.querySelector('[data-testid="fb"]')).not.toBeNull(),
    )
    await new Promise((r) => setTimeout(r, 50))
    expect(requests.filter((p) => p.endsWith('.svg'))).toEqual([])
  })
})
