import { asFlattenFailure } from './failure'
import {
  createIdentityTransform,
  createShiftedTransform,
  getMaximumFlattenScale,
  getTransformedBounds,
  insertNodeAfter,
  isPositiveAxisAlignedTransform,
} from './geometry'
import type { Bounds, FlattenableNode, FlattenedExport } from './types'
import { yieldToFigma } from './ui'

type SettledResult<T> =
  | {
      status: 'fulfilled'
      value: T
    }
  | {
      status: 'rejected'
      reason: unknown
    }

type ExportAttempt = {
  node: FlattenableNode
  result: SettledResult<FlattenedExport>
}

function settlePromise<T>(promise: Promise<T>): Promise<SettledResult<T>> {
  return promise.then(
    (value) => ({ status: 'fulfilled', value }),
    (reason) => ({ status: 'rejected', reason }),
  )
}

export async function exportSelection(nodes: readonly FlattenableNode[]): Promise<ExportAttempt[]> {
  const attempts: ExportAttempt[] = []

  for (const node of nodes) {
    attempts.push({
      node,
      result: await settlePromise(exportNodeWithContext(node)),
    })
    await yieldToFigma()
  }

  return attempts
}

function neutralizeExportClone(node: FlattenableNode): void {
  node.opacity = 1
  node.strokes = []
  node.effects = []
}

function createExportWrapper(node: FlattenableNode, bounds: Bounds, transform: Transform): FrameNode {
  const wrapper = figma.createFrame()
  let exportClone: FlattenableNode | null = null

  try {
    wrapper.name = `${node.name} — export helper`
    wrapper.fills = []
    wrapper.strokes = []
    wrapper.clipsContent = true
    wrapper.resizeWithoutConstraints(bounds.width, bounds.height)
    wrapper.relativeTransform = createIdentityTransform(bounds)
    insertNodeAfter(node, wrapper)

    exportClone = node.clone()
    wrapper.appendChild(exportClone)
    neutralizeExportClone(exportClone)
    exportClone.relativeTransform = createShiftedTransform(transform, bounds)
  } catch (error) {
    exportClone?.remove()
    wrapper.remove()
    throw error
  }

  return wrapper
}

function createDirectExportClone(node: FlattenableNode): FlattenableNode {
  let exportClone: FlattenableNode | null = null

  try {
    exportClone = node.clone()
    neutralizeExportClone(exportClone)
    return exportClone
  } catch (error) {
    exportClone?.remove()
    throw error
  }
}

async function exportNode(node: FlattenableNode): Promise<FlattenedExport> {
  const bounds = getTransformedBounds(node)
  const scale = getMaximumFlattenScale(bounds)
  const transform = node.relativeTransform
  const exportTarget = isPositiveAxisAlignedTransform(transform)
    ? createDirectExportClone(node)
    : createExportWrapper(node, bounds, transform)

  try {
    const bytes = await exportTarget.exportAsync({
      format: 'PNG',
      useAbsoluteBounds: true,
      constraint: {
        type: 'SCALE',
        value: scale,
      },
    })
    const image = figma.createImage(bytes)

    return {
      node,
      imageHash: image.hash,
      bounds,
    }
  } finally {
    exportTarget.remove()
  }
}

async function exportNodeWithContext(node: FlattenableNode): Promise<FlattenedExport> {
  try {
    return await exportNode(node)
  } catch (error) {
    throw asFlattenFailure(error, node, 'export', 'export')
  }
}
