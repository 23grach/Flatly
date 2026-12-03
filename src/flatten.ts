import { asFlattenFailure, withFailureContext } from './failure'
import { createIdentityTransform, getTransformedBounds, insertNodeAfter, translateNode } from './geometry'
import type {
  Bounds,
  FlattenableNode,
  FlattenedExport,
  FlatlySettings,
  InPlaceFlattenableNode,
  SourceContainerNode,
} from './types'

const RESULT_GAP = 24
const DEFAULT_GROUP_NAME = 'Flatly source layers'

function isInPlaceFlattenableNode(node: FlattenableNode): node is InPlaceFlattenableNode {
  return node.type === 'FRAME' || node.type === 'COMPONENT'
}

function isSourceLayersGroup(node: SceneNode): node is GroupNode {
  return node.type === 'GROUP' && node.name === DEFAULT_GROUP_NAME
}

function createImageFill(imageHash: string): ImagePaint {
  return {
    type: 'IMAGE',
    imageHash,
    scaleMode: 'FILL',
  }
}

function placeNodeBeside(sourceNode: FlattenableNode, placedNode: FlattenableNode | SourceContainerNode): void {
  const sourceBounds = getTransformedBounds(sourceNode)
  const placedBounds = getTransformedBounds(placedNode)
  const targetX = sourceBounds.x + sourceBounds.width + RESULT_GAP
  const targetY = sourceBounds.y

  translateNode(placedNode, targetX - placedBounds.x, targetY - placedBounds.y)
}

function createOriginalCopyBeside(node: FlattenableNode): FlattenableNode {
  const originalCopy = node.clone()
  originalCopy.name = `${node.name} — original`
  insertNodeAfter(node, originalCopy)
  placeNodeBeside(node, originalCopy)

  return originalCopy
}

function removeSourceLayers(container: SourceContainerNode): void {
  for (const child of [...container.children]) {
    child.remove()
  }
}

function preserveSourceLayersInGroup(container: SourceContainerNode): void {
  const children = [...container.children]

  if (children.length === 0) {
    return
  }

  const [existingWrapper] = children

  if (
    children.length === 1 &&
    existingWrapper !== undefined &&
    isSourceLayersGroup(existingWrapper)
  ) {
    existingWrapper.visible = false
    return
  }

  const sourceGroup = figma.group(children, container, 0)
  sourceGroup.name = DEFAULT_GROUP_NAME
  sourceGroup.visible = false
}

function applySourceLayerStrategy(container: SourceContainerNode, settings: FlatlySettings): void {
  if (!settings.preserveOriginals || settings.placement === 'beside') {
    removeSourceLayers(container)
    return
  }

  preserveSourceLayersInGroup(container)
}

function setFlattenedImage(
  container: SourceContainerNode,
  targetBounds: Bounds,
  imageBounds: Bounds,
): void {
  container.relativeTransform = createIdentityTransform(targetBounds)
  container.resizeWithoutConstraints(imageBounds.width, imageBounds.height)
}

function flattenContainer<T extends SourceContainerNode>(container: T, exportedFrame: FlattenedExport, settings: FlatlySettings): T {
  const sourceNode = exportedFrame.node
  const targetBounds = withFailureContext(sourceNode, 'read-bounds', () => getTransformedBounds(container))
  const sourceLayerOperation =
    settings.preserveOriginals && settings.placement === 'inside'
      ? 'preserve-source-layers'
      : 'remove-source-layers'

  withFailureContext(sourceNode, sourceLayerOperation, () => applySourceLayerStrategy(container, settings))
  withFailureContext(sourceNode, 'resize-result', () => setFlattenedImage(container, targetBounds, exportedFrame.bounds))
  withFailureContext(sourceNode, 'set-image', () => {
    container.fills = [createImageFill(exportedFrame.imageHash)]
  })

  return container
}

function replaceNodeContentsWithImage(exportedFrame: FlattenedExport, settings: FlatlySettings): InPlaceFlattenableNode {
  const { node } = exportedFrame

  if (!isInPlaceFlattenableNode(node)) {
    throw new Error('Only frames and main components can be flattened in place.')
  }

  if (settings.preserveOriginals && settings.placement === 'beside') {
    withFailureContext(node, 'create-original-copy', () => createOriginalCopyBeside(node))
  }

  return flattenContainer(node, exportedFrame, settings)
}

function createFlattenedFrameNextToInstance(exportedFrame: FlattenedExport, settings: FlatlySettings): FrameNode {
  const { node } = exportedFrame

  if (node.type !== 'INSTANCE') {
    throw new Error('Only instances can be flattened into a new frame.')
  }

  const instanceCopy = withFailureContext(node, 'create-detached-frame', () => node.clone())
  withFailureContext(node, 'place-result', () => {
    insertNodeAfter(node, instanceCopy)
  })

  const resultFrame = withFailureContext(node, 'detach-instance', () => instanceCopy.detachInstance())
  withFailureContext(node, 'configure-result', () => {
    resultFrame.name = node.name
  })
  withFailureContext(node, 'place-result', () => placeNodeBeside(node, resultFrame))

  return flattenContainer(resultFrame, exportedFrame, settings)
}

function flattenInstanceInPlace(exportedFrame: FlattenedExport, settings: FlatlySettings): FrameNode {
  const { node } = exportedFrame

  if (node.type !== 'INSTANCE') {
    throw new Error('Only instances can be flattened in place.')
  }

  if (settings.preserveOriginals && settings.placement === 'beside') {
    withFailureContext(node, 'create-original-copy', () => createOriginalCopyBeside(node))
  }

  const resultFrame = withFailureContext(node, 'detach-instance', () => node.detachInstance())
  withFailureContext(node, 'configure-result', () => {
    resultFrame.name = node.name
  })

  return flattenContainer(resultFrame, exportedFrame, settings)
}

function applyFlattenedExport(exportedFrame: FlattenedExport, settings: FlatlySettings): SourceContainerNode {
  if (exportedFrame.node.type === 'INSTANCE') {
    if (settings.preserveOriginals && settings.placement === 'inside') {
      return createFlattenedFrameNextToInstance(exportedFrame, settings)
    }

    return flattenInstanceInPlace(exportedFrame, settings)
  }

  return replaceNodeContentsWithImage(exportedFrame, settings)
}

export function applyFlattenedExportWithContext(exportedFrame: FlattenedExport, settings: FlatlySettings): SourceContainerNode {
  try {
    return applyFlattenedExport(exportedFrame, settings)
  } catch (error) {
    throw asFlattenFailure(error, exportedFrame.node, 'flatten', 'flatten')
  }
}
