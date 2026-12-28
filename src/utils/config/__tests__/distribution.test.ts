import { DEFAULT_PROVIDER_CONFIG } from "@read-frog/providers"
import { beforeEach, describe, expect, it } from "vitest"
import { browser } from "wxt/browser"
import { storage } from "#imports"
import { initializeConfig } from "@/utils/config/init"
import { migrateConfig } from "@/utils/config/migration"
import { getLocalConfig } from "@/utils/config/storage"
import { CONFIG_SCHEMA_VERSION, CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "@/utils/constants/config"
import { getBuiltInActions } from "@/utils/custom-actions"
import { IS_PURE_BUILD } from "@/utils/distribution"
import { DEFAULT_BUILT_IN_AI_PROVIDER_ID } from "@/utils/providers/provider-registry"
import { testSeries as v129TestSeries } from "./example/v129"
import { testSeries as v157TestSeries } from "./example/v157"

describe.skipIf(!IS_PURE_BUILD)("pure config lifecycle", () => {
  beforeEach(async () => {
    await browser.storage.local.clear()
  })

  it("starts translation and built-in actions on local providers", async () => {
    await initializeConfig()
    const config = (await getLocalConfig())!
    const enabledProviderIds = config.providersConfig
      .filter((provider) => provider.enabled)
      .map((provider) => provider.id)

    expect(enabledProviderIds).toContain(config.pageTranslation.providerId)
    for (const action of getBuiltInActions(config.selectionToolbar)) {
      expect(enabledProviderIds).toContain(action.providerId)
    }
    expect(config.selectionToolbar.noteSuggestion.enabled).toBe(false)
    expect(config.difficultWords.enabled).toBe(false)
  })

  it("upgrades 1.69 settings without restoring promotions or changing a custom model", async () => {
    const config = await migrateConfig(
      structuredClone(v157TestSeries["complex-config-from-v020"]!.config),
      157,
    )
    expect(config.connectedApps.anki.connected).toBe(false)
    expect(config.providersConfig.map((provider) => provider.provider)).not.toContain(
      "jalapenocloud",
    )
    expect(config.providersConfig.find((provider) => provider.provider === "openai")).toMatchObject(
      {
        apiKey: "sk-custom-prompt-key",
        model: { isCustomModel: true, customModel: "translate-gpt-custom" },
      },
    )
  })

  it("upgrades a v129 config without losing local credentials or enabling cloud features", async () => {
    const config = await migrateConfig(
      structuredClone(v129TestSeries["complex-config-from-v020"]!.config),
      129,
    )
    expect(config.pageTranslation.enabled).toBe(true)
    expect(config.customActions.enabled).toBe(true)
    expect(config.videoSubtitles.platforms.primevideo).toBe("off")
    expect(config.difficultWords.enabled).toBe(false)
    expect(config.selectionToolbar.noteSuggestion.enabled).toBe(false)
    expect(
      config.providersConfig.find((provider) => provider.id === "openai-default"),
    ).toMatchObject({
      apiKey: "sk-custom-prompt-key",
      model: { isCustomModel: true, customModel: "translate-gpt-custom" },
    })
  })

  it("keeps saved preferences while replacing official-only services on startup", async () => {
    const saved = structuredClone(DEFAULT_CONFIG)
    saved.language.targetCode = "ja"
    saved.betaExperience.cloudSync = true
    saved.siteIntros.enabled = true
    saved.tts.useReadFrogVoice = true
    saved.translationHub.noteSuggestion = true
    saved.fileTranslation.enabled = true
    saved.chat.providerId = DEFAULT_BUILT_IN_AI_PROVIDER_ID
    saved.providersConfig.push(
      structuredClone(DEFAULT_PROVIDER_CONFIG.jalapenocloud),
      structuredClone(DEFAULT_PROVIDER_CONFIG.ifapi),
    )
    saved.builtInAi.models["gpt-6-luna"] = { reasoning: { chat: "high" } }
    saved.translationHub.selectedProviderIds = [
      DEFAULT_BUILT_IN_AI_PROVIDER_ID,
      DEFAULT_PROVIDER_CONFIG.ifapi.id,
      DEFAULT_PROVIDER_CONFIG["microsoft-translate"].id,
    ]
    saved.videoSubtitles.providerId = DEFAULT_BUILT_IN_AI_PROVIDER_ID
    saved.pageTranslation.providerId = DEFAULT_PROVIDER_CONFIG.jalapenocloud.id
    saved.selectionToolbar.noteSuggestion.enabled = true
    saved.difficultWords.enabled = true
    saved.pageTranslation.enabled = false
    saved.selectionToolbar.builtInActions.dictionary.providerId = DEFAULT_BUILT_IN_AI_PROVIDER_ID
    saved.selectionToolbar.builtInActions.dictionary.maimemo = {
      enabled: true,
      notepadTitle: "Personal",
    }
    saved.selectionToolbar.builtInActions.dictionary.saveDestination = "maimemo"
    saved.selectionToolbar.builtInActions.dictionary.notebaseConnection = {
      notebaseId: "dictionary",
      notebaseNameSnapshot: "Dictionary",
      connectedAccount: { id: "reader", name: "Reader", email: "reader@example.com" },
      mappings: [],
    }
    const rawConfig = {
      ...saved,
      providersConfig: saved.providersConfig.map((provider) =>
        provider.provider === "ifapi"
          ? { ...provider, model: { model: "retired-model" } }
          : provider,
      ),
    }
    const imported = await migrateConfig(rawConfig, CONFIG_SCHEMA_VERSION)
    await storage.setItem(`local:${CONFIG_STORAGE_KEY}`, rawConfig)
    await storage.setMeta(`local:${CONFIG_STORAGE_KEY}`, {
      schemaVersion: CONFIG_SCHEMA_VERSION,
    })

    await initializeConfig()
    const config = (await getLocalConfig())!
    const enabledProviderIds = config.providersConfig
      .filter((provider) => provider.enabled)
      .map((provider) => provider.id)

    expect(config).toEqual(imported)
    expect(await storage.getItem(`local:${CONFIG_STORAGE_KEY}`)).toEqual(config)
    expect(config.language.targetCode).toBe("ja")
    expect(config.pageTranslation.enabled).toBe(false)
    expect(config.builtInAi.models).toEqual({})
    expect(config.betaExperience).toMatchObject({ cloudSync: false })
    expect(config.siteIntros.enabled).toBe(false)
    expect(config.tts.useReadFrogVoice).toBe(false)
    expect(config.translationHub.noteSuggestion).toBe(false)
    expect(config.fileTranslation.enabled).toBe(false)
    expect(enabledProviderIds).toContain(config.chat.providerId)
    expect(config.translationHub.selectedProviderIds).toEqual([
      DEFAULT_PROVIDER_CONFIG["microsoft-translate"].id,
    ])
    expect(config.providersConfig.some((provider) => provider.provider === "ifapi")).toBe(false)
    expect(enabledProviderIds).toContain(config.videoSubtitles.providerId)
    expect(enabledProviderIds).not.toContain(DEFAULT_PROVIDER_CONFIG.jalapenocloud.id)
    expect(enabledProviderIds).toContain(config.pageTranslation.providerId)
    expect(enabledProviderIds).toContain(
      config.selectionToolbar.builtInActions.dictionary.providerId,
    )
    expect(config.selectionToolbar.builtInActions.dictionary.maimemo).toBeUndefined()
    expect(config.selectionToolbar.builtInActions.dictionary.saveDestination).toBeUndefined()
    expect(config.selectionToolbar.builtInActions.dictionary.notebaseConnection).toBeUndefined()
    expect(config.selectionToolbar.noteSuggestion.enabled).toBe(false)
    expect(config.difficultWords.enabled).toBe(false)
  })
})
