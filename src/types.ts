export type SourcePlacement = 'inside' | 'beside'
export type NativeSettingsChoice = 'keep-inside' | 'keep-beside' | 'remove'

export type FlatlySettings = {
  preserveOriginals: boolean
  placement: SourcePlacement
}

export type Bounds = {
  x: number
  y: number
  width: number
  height: number
}

export type FlattenableNode = FrameNode | ComponentNode | InstanceNode
export type InPlaceFlattenableNode = FrameNode | ComponentNode
export type SourceContainerNode = FrameNode | ComponentNode

export type FlattenedExport = {
  node: FlattenableNode
  imageHash: string
  bounds: Bounds
}

export type FlattenFailurePhase = 'export' | 'flatten'
export type FlattenFailureOperation =
  | 'export'
  | 'read-bounds'
  | 'create-original-copy'
  | 'create-detached-frame'
  | 'place-result'
  | 'detach-instance'
  | 'configure-result'
  | 'preserve-source-layers'
  | 'remove-source-layers'
  | 'resize-result'
  | 'set-image'
  | 'flatten'
