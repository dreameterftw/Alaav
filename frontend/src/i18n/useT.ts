import { useCallback } from 'react'
import english from './en.json'
import hindi from './hi.json'
import { useAppContext } from '../state/AppContext'
import type { Language } from '../types'

type TranslationMessages = { [Key in keyof typeof english]: string }
const translations = { en: english, hi: hindi } satisfies Record<Language, TranslationMessages>
export type TranslationKey = keyof typeof english

export function useT() {
  const { language } = useAppContext()
  return useCallback(
    (key: TranslationKey) => translations[language][key] ?? translations.en[key],
    [language],
  )
}
