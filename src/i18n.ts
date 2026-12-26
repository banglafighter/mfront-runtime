import { createInstance, type i18n, type TOptions } from "i18next"
import LanguageDetector from "i18next-browser-languagedetector"
import { useTranslation } from "react-i18next"

export type TranslationOptions = TOptions

let instance: i18n | undefined

export function getI18n(): i18n {
    if (instance) {
        return instance
    }

    const engine = createInstance()
    const browser = typeof window !== "undefined" && typeof document !== "undefined"
    if (browser) {
        engine.use(LanguageDetector)
        engine.on("languageChanged", language => {
            document.documentElement.lang = language
            document.documentElement.dir = engine.dir(language)
        })
    }

    void engine.init({
        resources: {},
        initAsync: false,
        lng: browser ? undefined : "en",
        fallbackLng: "en",
        interpolation: { escapeValue: false },
        detection: {
            order: ["querystring", "localStorage", "navigator", "htmlTag"],
            lookupQuerystring: "lng",
            caches: ["localStorage"],
        },
        react: { useSuspense: false, bindI18nStore: "added removed" },
    })
    instance = engine
    return engine
}

export function useI18n(): void {
    useTranslation(undefined, { i18n: getI18n() })
}
