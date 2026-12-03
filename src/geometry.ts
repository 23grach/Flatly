import type { Bounds, FlattenableNode, SourceContainerNode } from './types'

const FIGMA_IMAGE_MAX_DIMENSION = 4096
const MAX_AUTO_UPSCALE = 24
const MAX_AUTO_PIXEL_COUNT = 4_000_000
const TRANSFORM_EPSILON = 0.0001

function transformPoint(transform: Transform, x: number, y: number): Vector {
  return {
    x: transform[0][0] * x + transform[0][1] * y + transform[0][2],
    y: transform[1][0] * x + transform[1][1] * y + transform[1][2],
  }
}

export function getTransformedBounds(node: FlattenableNode | SourceContainerNode): Bounds {
  const transform = node.relativeTransform
  const points = [
    transformPoint(transform, 0, 0),
    transformPoint(transform, node.width, 0),
    transformPoint(transform, 0, node.height),
    transformPoint(transform, node.width, node.height),
  ]
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const maxX = Math.max(...xs)
  const maxY = Math.max(...ys)

  return {
    x: minX,
    y: minY,
    width: Math.max(maxX - minX, 0.01),
    height: Math.max(maxY - minY, 0.01),
  }
}

export function getMaximumFlattenScale(bounds: Bounds): number {
  const maxDimension = Math.max(bounds.width, bounds.height)

  if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
    return 1
  }

  const pixelArea = bounds.width * bounds.height
  const pixelBudgetScale =
    Number.isFinite(pixelArea) && pixelArea > 0 ? Math.sqrt(MAX_AUTO_PIXEL_COUNT / pixelArea) : MAX_AUTO_UPSCALE

  return Math.min(FIGMA_IMAGE_MAX_DIMENSION / maxDimension, MAX_AUTO_UPSCALE, pixelBudgetScale)
}

export function createIdentityTransform(bounds: Bounds): Transform {
  return [
    [1, 0, bounds.x],
    [0, 1, bounds.y],
  ]
}

export function createShiftedTransform(transform: Transform, bounds: Bounds): Transform {
  return [
    [transform[0][0], transform[0][1], transform[0][2] - bounds.x],
    [transform[1][0], transform[1][1], transform[1][2] - bounds.y],
  ]
}

export function isPositiveAxisAlignedTransform(transform: Transform): boolean {
  return (
    Math.abs(transform[0][1]) <= TRANSFORM_EPSILON &&
    Math.abs(transform[1][0]) <= TRANSFORM_EPSILON &&
    transform[0][0] > TRANSFORM_EPSILON &&
    transform[1][1] > TRANSFORM_EPSILON
  )
}

export function translateNode(node: FlattenableNode | SourceContainerNode, dx: number, dy: number): void {
  const transform = node.relativeTransform

  node.relativeTransform = [
    [transform[0][0], transform[0][1], transform[0][2] + dx],
    [transform[1][0], transform[1][1], transform[1][2] + dy],
  ]
}

export function insertNodeAfter(sourceNode: SceneNode, insertedNode: SceneNode): void {
  const parent = sourceNode.parent

  if (parent === null) {
    return
  }

  const sourceIndex = parent.children.indexOf(sourceNode)

  if (sourceIndex === -1) {
    parent.appendChild(insertedNode)
  } else {
    parent.insertChild(sourceIndex + 1, insertedNode)
  }
}
