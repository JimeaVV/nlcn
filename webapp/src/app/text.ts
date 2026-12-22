import type { Language } from '../engine/vnFood'
import { currentLanguage, useLanguage } from './preferences'

type Text = Record<string, string | ((...values: never[]) => string)>

/** The words of one screen in both languages; English must have the same keys. */
export const defineText = <T extends Text>(text: { vi: T; en: NoInfer<T> }): Record<Language, T> => text

export const useText = <T>(text: Record<Language, T>): T => text[useLanguage()]
/** Outside a component, for example in a message shown after saving. */
export const textNow = <T>(text: Record<Language, T>): T => text[currentLanguage()]
