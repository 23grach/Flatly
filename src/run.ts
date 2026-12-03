import { asFlattenFailure, FlattenFailure, getBatchMessage, getFailureSummary, logFlattenFailure } from './failure'
import { exportSelection } from './export'
import { applyFlattenedExportWithContext } from './flatten'
import { validateSelection } from './selection'
import {
  getNativeSettingsChoice,
  getNativeSettingsSuggestions,
  loadSettings,
  saveNativeSettings,
  SETTINGS_PARAMETER_KEY,
} from './settings'
import type { FlattenedExport } from './types'
import { closeWithMessage, yieldToFigma } from './ui'

const FLATTEN_COMMAND = 'flatten'
const SETTINGS_COMMAND = 'settings'

async function run(): Promise<void> {
  const nodes = validateSelection(figma.currentPage.selection)

  if (nodes === null) {
    return
  }

  const settings = await loadSettings()
  let progressNotification =
    nodes.length > 1
      ? figma.notify(`Flattening ${nodes.length} layers…`, {
          timeout: Infinity,
        })
      : null

  try {
    const exportAttempts = await exportSelection(nodes)
    const exportedFrames: FlattenedExport[] = []
    let flattenedNodeCount = 0
    const failures: FlattenFailure[] = []

    for (const { node, result } of exportAttempts) {
      if (result.status === 'fulfilled') {
        exportedFrames.push(result.value)
        continue
      }

      const failure = asFlattenFailure(result.reason, node, 'export', 'export')
      failures.push(failure)
      logFlattenFailure(failure)
    }

    progressNotification?.cancel()
    progressNotification =
      exportedFrames.length > 1
        ? figma.notify(`Applying ${exportedFrames.length} flattened layers…`, {
            timeout: Infinity,
          })
        : null

    for (const exportedFrame of exportedFrames) {
      let mutationBoundaryOpen = false

      try {
        figma.commitUndo()
        mutationBoundaryOpen = true

        applyFlattenedExportWithContext(exportedFrame, settings)

        mutationBoundaryOpen = false
        flattenedNodeCount += 1
      } catch (error) {
        const failure = asFlattenFailure(error, exportedFrame.node, 'flatten', 'flatten')

        if (mutationBoundaryOpen) {
          try {
            figma.triggerUndo()
            mutationBoundaryOpen = false
          } catch (rollbackError) {
            console.error('[Flatly] Could not restore the failed node.', {
              cause: rollbackError,
              nodeId: failure.nodeId,
              nodeName: failure.nodeName,
            })
            progressNotification?.cancel()
            closeWithMessage(
              `Couldn't restore "${failure.nodeName}" after the error. Flattening stopped. Check the document, then use Undo if needed.`,
            )
            return
          }
        }

        failures.push(failure)
        logFlattenFailure(failure)
      }

      await yieldToFigma()
    }

    progressNotification?.cancel()
    closeWithMessage(getBatchMessage(nodes.length, flattenedNodeCount, failures))
  } catch (error) {
    progressNotification?.cancel()

    if (error instanceof FlattenFailure) {
      logFlattenFailure(error)
      closeWithMessage(getFailureSummary(error))
      return
    }

    closeWithMessage('Couldn\'t flatten the selection. Make sure every selected frame, component, or instance can be exported.')
  }
}

async function main(command: string, parameters: ParameterValues | undefined): Promise<void> {
  if (command === SETTINGS_COMMAND) {
    await saveNativeSettings(parameters)
    return
  }

  if (command !== FLATTEN_COMMAND) {
    closeWithMessage("Flatly couldn't start this action. Run the plugin again.")
    return
  }

  await run()
}

export function startPlugin(): void {
  figma.parameters.on('input', async ({ key, query, result }) => {
    if (key !== SETTINGS_PARAMETER_KEY) {
      return
    }

    const settings = await loadSettings()
    const suggestions = getNativeSettingsSuggestions(getNativeSettingsChoice(settings), query)

    if (suggestions.length === 0) {
      result.setError('Choose an original-layer option.')
      return
    }

    result.setSuggestions(suggestions)
  })

  figma.on('run', ({ command, parameters }) => {
    void main(command, parameters).catch((error: unknown) => {
      console.error('[Flatly] The plugin stopped unexpectedly.', { cause: error })
      closeWithMessage("Flatly couldn't finish this action. Try again.")
    })
  })
}
