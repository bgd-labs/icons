// Figma plugin shell. All decisions come from plan.ts; this file only talks
// to the Figma API. It touches nothing it does not own: every top-level node
// it creates carries the OWNER marker, and only marked nodes are updated or
// removed.

import { parseBundle } from './bundle.ts'
import { planMirror, reconcile } from './plan.ts'
import type { ExistingSet, PlannedSet, PlannedVariant } from './plan.ts'

const OWNER = 'bgd-icons-mirror'
const KEY = 'bgd-icons-key'
const HASH = 'bgd-icons-hash'
const PROGRESS_EVERY = 25

figma.showUI(__html__, { width: 360, height: 260 })

figma.ui.onmessage = async (msg: { type: string; bundle?: unknown }) => {
  if (msg.type === 'cancel') {
    figma.closePlugin()
    return
  }
  if (msg.type !== 'build') return
  const parsed = parseBundle(msg.bundle)
  if (!parsed.ok) {
    figma.ui.postMessage({ type: 'error', text: parsed.error })
    return
  }
  try {
    const totals = await mirror(parsed.bundle)
    const text = `Created ${totals.created}, updated ${totals.updated}, unchanged ${totals.kept}, removed ${totals.removed}.`
    figma.ui.postMessage({ type: 'done', text })
    figma.notify(`BGD icons mirror: ${text}`)
  } catch (e) {
    figma.ui.postMessage({
      type: 'error',
      text: e instanceof Error ? e.message : String(e),
    })
  }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

async function pageFor(name: string): Promise<PageNode> {
  let page = figma.root.children.find((p) => p.name === name)
  if (!page) {
    page = figma.createPage()
    page.name = name
  }
  await page.loadAsync()
  return page
}

function ownedSets(page: PageNode): ComponentSetNode[] {
  return page.children.filter(
    (n): n is ComponentSetNode =>
      n.type === 'COMPONENT_SET' && n.getPluginData(OWNER) === '1',
  )
}

function stamp(node: ComponentSetNode, set: PlannedSet): void {
  node.name = set.name
  node.description = set.description
  node.x = set.x
  node.y = set.y
  node.setPluginData(OWNER, '1')
  node.setPluginData(KEY, set.key)
  node.setPluginData(HASH, set.hash)
}

function makeVariant(
  page: PageNode,
  set: PlannedSet,
  v: PlannedVariant,
): ComponentNode {
  const component = figma.createComponentFromNode(
    figma.createNodeFromSvg(v.svg),
  )
  component.name = v.name
  page.appendChild(component)
  component.x = set.x + v.dx
  component.y = set.y + v.dy
  return component
}

function createSet(page: PageNode, set: PlannedSet): void {
  const components = set.variants.map((v) => makeVariant(page, set, v))
  stamp(figma.combineAsVariants(components, page), set)
}

function replaceArtwork(component: ComponentNode, svg: string): void {
  const fresh = figma.createNodeFromSvg(svg)
  for (const child of [...component.children]) child.remove()
  for (const child of [...fresh.children]) component.appendChild(child)
  fresh.remove()
}

async function updateSet(
  page: PageNode,
  nodeId: string,
  set: PlannedSet,
): Promise<void> {
  const node = await figma.getNodeByIdAsync(nodeId)
  if (!node || node.type !== 'COMPONENT_SET') return createSet(page, set)
  const targets = set.variants.map((v) => ({
    v,
    component: node.children.find(
      (c): c is ComponentNode => c.type === 'COMPONENT' && c.name === v.name,
    ),
  }))
  if (targets.some((t) => !t.component)) {
    node.remove()
    return createSet(page, set)
  }
  for (const { v, component } of targets) replaceArtwork(component!, v.svg)
  stamp(node, set)
}

async function repositionSet(nodeId: string, set: PlannedSet): Promise<void> {
  const node = await figma.getNodeByIdAsync(nodeId)
  if (node && node.type === 'COMPONENT_SET') stamp(node, set)
}

async function mirror(bundle: Parameters<typeof planMirror>[0]) {
  const totals = { created: 0, updated: 0, kept: 0, removed: 0 }
  const plan = planMirror(bundle)
  let done = 0

  for (const planned of plan.pages) {
    const page = await pageFor(planned.name)
    await figma.setCurrentPageAsync(page)

    const existing: ExistingSet[] = ownedSets(page).map((n) => ({
      nodeId: n.id,
      key: n.getPluginData(KEY),
      hash: n.getPluginData(HASH),
    }))
    const actions = reconcile(planned.sets, existing)

    for (const id of actions.remove) {
      const node = await figma.getNodeByIdAsync(id)
      if (
        node &&
        'getPluginData' in node &&
        node.getPluginData(OWNER) === '1'
      ) {
        node.remove()
        totals.removed++
      }
    }
    for (const set of actions.create) {
      createSet(page, set)
      totals.created++
      if (++done % PROGRESS_EVERY === 0) {
        figma.ui.postMessage({
          type: 'progress',
          text: `${planned.name}: ${set.name}`,
        })
        await tick()
      }
    }
    for (const { nodeId, set } of actions.update) {
      await updateSet(page, nodeId, set)
      totals.updated++
      if (++done % PROGRESS_EVERY === 0) await tick()
    }
    for (const { nodeId, set } of actions.keep) {
      await repositionSet(nodeId, set)
      totals.kept++
    }
  }
  return totals
}
