export function closeWithMessage(message: string): void {
  figma.closePlugin(message)
}

export function yieldToFigma(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}
