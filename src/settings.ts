import type { FlatlySettings, NativeSettingsChoice, SourcePlacement } from './types'
import { closeWithMessage } from './ui'

const SETTINGS_STORAGE_KEY = 'flatly.settings.v1'
export const SETTINGS_PARAMETER_KEY = 'settings'

const DEFAULT_SETTINGS: FlatlySettings = {
  preserveOriginals: true,
  placement: 'inside',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type ParameterSuggestion = {
  name: string
  data: NativeSettingsChoice
}

function filterSuggestions(suggestions: readonly ParameterSuggestion[], query: string): ParameterSuggestion[] {
  const normalizedQuery = query.trim().toLowerCase()

  if (normalizedQuery.length === 0) {
    return [...suggestions]
  }

  return suggestions.filter((suggestion) => suggestion.name.toLowerCase().includes(normalizedQuery))
}

const NATIVE_SETTINGS_OPTIONS: ReadonlyArray<{
  name: string
  data: NativeSettingsChoice
  preserveOriginals: boolean
  placement: SourcePlacement
}> = [
  {
    name: 'Keep original layers inside the result',
    data: 'keep-inside',
    preserveOriginals: true,
    placement: 'inside',
  },
  {
    name: 'Keep original layers beside the result',
    data: 'keep-beside',
    preserveOriginals: true,
    placement: 'beside',
  },
  {
    name: 'Remove original layers',
    data: 'remove',
    preserveOriginals: false,
    placement: 'inside',
  },
]

export function getNativeSettingsChoice(settings: Pick<FlatlySettings, 'preserveOriginals' | 'placement'>): NativeSettingsChoice {
  if (!settings.preserveOriginals) {
    return 'remove'
  }

  return settings.placement === 'inside' ? 'keep-inside' : 'keep-beside'
}

export function getNativeSettingsSuggestions(preferredChoice: NativeSettingsChoice, query = ''): ParameterSuggestion[] {
  const orderedOptions = [
    ...NATIVE_SETTINGS_OPTIONS.filter((option) => option.data === preferredChoice),
    ...NATIVE_SETTINGS_OPTIONS.filter((option) => option.data !== preferredChoice),
  ]
  const suggestions = orderedOptions.map(({ name, data }) => ({ name, data }))

  return filterSuggestions(suggestions, query)
}

function parseNativeSettingsChoice(value: unknown): NativeSettingsChoice | null {
  return value === 'keep-inside' || value === 'keep-beside' || value === 'remove' ? value : null
}

function parsePlacement(value: unknown, fallback: SourcePlacement): SourcePlacement {
  return value === 'inside' || value === 'beside' ? value : fallback
}

export function normalizeSettings(value: unknown): FlatlySettings {
  const settings = isRecord(value) ? value : {}
  const preserveOriginals =
    typeof settings.preserveOriginals === 'boolean' ? settings.preserveOriginals : DEFAULT_SETTINGS.preserveOriginals
  const placement = parsePlacement(settings.placement, DEFAULT_SETTINGS.placement)

  return {
    preserveOriginals,
    placement,
  }
}

export async function loadSettings(): Promise<FlatlySettings> {
  try {
    const storedSettings = await figma.clientStorage.getAsync(SETTINGS_STORAGE_KEY)
    return normalizeSettings(storedSettings)
  } catch (_error) {
    return DEFAULT_SETTINGS
  }
}

async function saveSettings(settings: unknown): Promise<FlatlySettings> {
  const normalizedSettings = normalizeSettings(settings)
  await figma.clientStorage.setAsync(SETTINGS_STORAGE_KEY, normalizedSettings)
  return normalizedSettings
}

export async function saveNativeSettings(parameters: ParameterValues | undefined): Promise<void> {
  const currentSettings = await loadSettings()
  const choice = parseNativeSettingsChoice(parameters?.[SETTINGS_PARAMETER_KEY])

  if (choice === null) {
    closeWithMessage('No settings changed.')
    return
  }

  const selectedOption = NATIVE_SETTINGS_OPTIONS.find((option) => option.data === choice)

  if (!selectedOption) {
    closeWithMessage('No settings changed.')
    return
  }

  try {
    await saveSettings({
      ...currentSettings,
      preserveOriginals: selectedOption.preserveOriginals,
      placement: selectedOption.preserveOriginals ? selectedOption.placement : currentSettings.placement,
    })
    closeWithMessage('Settings saved.')
  } catch (_error) {
    closeWithMessage('Couldn\'t save settings. Try again.')
  }
}
