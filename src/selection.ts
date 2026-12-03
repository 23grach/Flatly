import type { FlattenableNode } from './types'
import { closeWithMessage } from './ui'

function isFlattenableNode(node: SceneNode): node is FlattenableNode {
  return node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE'
}

function hasSelectedAncestor(node: FlattenableNode, selectedNodeIds: Set<string>): boolean {
  let parent = node.parent

  while (parent !== null) {
    if (selectedNodeIds.has(parent.id)) {
      return true
    }

    parent = parent.parent
  }

  return false
}

export function validateSelection(selection: readonly SceneNode[]): FlattenableNode[] | null {
  const errorMessage = getSelectionError(selection)

  if (errorMessage !== null) {
    closeWithMessage(errorMessage)
    return null
  }

  return selection.filter(isFlattenableNode)
}

export function getSelectionError(selection: readonly SceneNode[]): string | null {
  if (selection.length === 0) {
    return 'Select at least one frame, main component, or instance to flatten.'
  }

  if (!selection.every(isFlattenableNode)) {
    return 'Flatly can flatten only frames, main components, and instances. Remove other layer types from your selection.'
  }

  const nodes = selection.filter(isFlattenableNode)
  const selectedNodeIds = new Set(nodes.map((node) => node.id))

  if (nodes.some((node) => hasSelectedAncestor(node, selectedNodeIds))) {
    return "Select separate frames, main components, or instances. Don't select a parent and a nested layer together."
  }

  return null
}
