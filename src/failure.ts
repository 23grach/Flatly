import type { FlattenFailureOperation, FlattenFailurePhase, FlattenableNode } from './types'

const FAILURE_OPERATION_MESSAGES: Record<FlattenFailureOperation, string> = {
  export: 'Couldn\'t export it as a PNG. Check that it can be exported, then try again',
  'read-bounds': 'Couldn\'t read its size. Try again',
  'create-original-copy': 'Couldn\'t copy it to keep the original. Try again',
  'create-detached-frame': 'Couldn\'t create a flattened frame from it. Try again',
  'place-result': 'Couldn\'t place the flattened result. Try again',
  'detach-instance': 'Couldn\'t detach it. Try again',
  'configure-result': 'Couldn\'t set up the flattened result. Try again',
  'preserve-source-layers': 'Couldn\'t keep the original layers. Try again',
  'remove-source-layers': 'Couldn\'t remove the original layers. Try again',
  'resize-result': 'Couldn\'t resize the flattened result. Try again',
  'set-image': 'Couldn\'t apply the flattened image. Try again',
  flatten: 'Couldn\'t flatten it. Try again',
}

export class FlattenFailure extends Error {
  readonly nodeId: string
  readonly nodeName: string
  readonly nodeType: FlattenableNode['type']
  readonly phase: FlattenFailurePhase
  readonly operation: FlattenFailureOperation
  readonly cause: unknown

  constructor(node: FlattenableNode, phase: FlattenFailurePhase, operation: FlattenFailureOperation, cause: unknown) {
    super(`"${node.name}": ${FAILURE_OPERATION_MESSAGES[operation]}.`)
    this.name = 'FlattenFailure'
    this.nodeId = node.id
    this.nodeName = node.name
    this.nodeType = node.type
    this.phase = phase
    this.operation = operation
    this.cause = cause
  }
}

export function asFlattenFailure(
  error: unknown,
  node: FlattenableNode,
  phase: FlattenFailurePhase,
  operation: FlattenFailureOperation,
): FlattenFailure {
  if (error instanceof FlattenFailure) {
    return error
  }

  return new FlattenFailure(node, phase, operation, error)
}

export function withFailureContext<T>(
  node: FlattenableNode,
  operation: FlattenFailureOperation,
  callback: () => T,
): T {
  try {
    return callback()
  } catch (error) {
    throw asFlattenFailure(error, node, 'flatten', operation)
  }
}

export function logFlattenFailure(failure: FlattenFailure): void {
  console.error('[Flatly] Flattening failed.', {
    cause: failure.cause,
    nodeId: failure.nodeId,
    nodeName: failure.nodeName,
    nodeType: failure.nodeType,
    operation: failure.operation,
    phase: failure.phase,
  })
}

function getLayerLabel(layerCount: number): 'layer' | 'layers' {
  return layerCount === 1 ? 'layer' : 'layers'
}

function getFlattenedMessage(layerCount: number): string {
  return `Flattened ${layerCount} ${getLayerLabel(layerCount)}.`
}

export function getFailureSummary(failure: FlattenFailure): string {
  return `"${failure.nodeName}": ${FAILURE_OPERATION_MESSAGES[failure.operation]}.`
}

export function getBatchMessage(
  totalNodeCount: number,
  flattenedNodeCount: number,
  failures: readonly FlattenFailure[],
): string {
  if (failures.length === 0) {
    return getFlattenedMessage(flattenedNodeCount)
  }

  const maxDisplayedFailures = 8
  const displayedFailures = failures.slice(0, maxDisplayedFailures).map((failure) => `- ${getFailureSummary(failure)}`)

  if (failures.length > maxDisplayedFailures) {
    const remainingFailureCount = failures.length - maxDisplayedFailures
    displayedFailures.push(
      `- ${remainingFailureCount} more ${getLayerLabel(remainingFailureCount)} couldn't be flattened.`,
    )
  }

  return [
    `Flattened ${flattenedNodeCount} of ${totalNodeCount} ${getLayerLabel(totalNodeCount)}.`,
    '',
    'Couldn\'t flatten:',
    ...displayedFailures,
  ].join('\n')
}
