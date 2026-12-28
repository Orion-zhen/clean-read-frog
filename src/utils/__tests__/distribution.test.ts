import { describe, expect, it } from "vitest"
import { SEARCH_ITEMS } from "@/entrypoints/options/command-palette/search-items"
import { getSidePanelTools } from "@/entrypoints/sidepanel/tools"
import { chatSystemPrompt } from "@/utils/chat/system-prompt"
import { createConfigSyncState, isConfigSyncActiveIn } from "@/utils/config-sync/state"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { AVAILABLE_FEATURE_KEYS, getShownFeatureKeys } from "@/utils/constants/feature-providers"
import { API_PROVIDER_ITEMS, DEFAULT_PROVIDER_CONFIG_LIST } from "@/utils/constants/providers"
import { IS_PURE_BUILD } from "@/utils/distribution"
import { childrenOf, isFeatureOn } from "@/utils/features"
import { CUSTOM_ACTION_NOTEBASE_SECTION_ID, getConnectedAppCardId } from "@/utils/navigation"
import { getSystemProviderIdsForCapability } from "@/utils/providers/provider-registry"

describe.skipIf(IS_PURE_BUILD)("official distribution", () => {
  it("keeps note suggestion and analytics settings available", () => {
    expect(AVAILABLE_FEATURE_KEYS).toContain("noteSuggestion")
    expect(SEARCH_ITEMS.map((item) => item.sectionId)).toEqual(
      expect.arrayContaining(["selection-toolbar-note-suggestion", "analytics"]),
    )
  })
})

describe.skipIf(!IS_PURE_BUILD)("pure distribution", () => {
  it("offers local providers without promoted or hosted options", () => {
    const catalog = Object.keys(API_PROVIDER_ITEMS)
    const defaults = DEFAULT_PROVIDER_CONFIG_LIST.map((provider) => provider.provider)
    expect(catalog).toContain("openai")
    expect(defaults).toEqual(expect.arrayContaining(["openai", "microsoft-translate"]))
    for (const provider of ["jalapenocloud", "ifapi", "atlascloud", "tensdaq"]) {
      expect(catalog).not.toContain(provider)
      expect(defaults).not.toContain(provider)
    }
    expect(getSystemProviderIdsForCapability("pageTranslation")).toEqual([])
    expect(getSystemProviderIdsForCapability("customAction")).toEqual([])
  })

  it("simple mode cannot expose the official note suggestion switch", () => {
    const config = structuredClone(DEFAULT_CONFIG)
    config.selectionToolbar.noteSuggestion.enabled = true
    config.pageTranslation.enabled = false
    expect(childrenOf("selectionToolbar.translate")).not.toContain(
      "selectionToolbar.translate.noteSuggestion",
    )
    expect(isFeatureOn(config, "selectionToolbar.translate.noteSuggestion")).toBe(false)
    expect(getShownFeatureKeys(config)).not.toContain("noteSuggestion")
    expect(getShownFeatureKeys(config)).not.toContain("pageTranslation")
    expect(getShownFeatureKeys(config)).toContain("videoSubtitles")
  })

  it("keeps local Chat and translation without notebook tools or paid search", () => {
    expect(getSidePanelTools(DEFAULT_CONFIG).map((tool) => tool.id)).toEqual(["chat", "translate"])
    expect(getSystemProviderIdsForCapability("chat")).toEqual([])
    const prompt = chatSystemPrompt(["read_page", "read_url"])
    expect(prompt).not.toMatch(/web_search|signing in|Notebase/)
    expect(prompt).toContain("read_url")
  })
  it("ignores a still-active official sync session after switching to Pure", () => {
    expect(
      isConfigSyncActiveIn({
        ...createConfigSyncState(),
        enabled: true,
        accountId: "user",
        session: { userId: "user", digest: null, account: null },
      }),
    ).toBe(false)
  })

  it("does not offer cloud or analytics settings", () => {
    expect(AVAILABLE_FEATURE_KEYS).not.toContain("noteSuggestion")
    const sections = SEARCH_ITEMS.map((item) => item.sectionId)
    expect(sections).toEqual(
      expect.arrayContaining(["webdav-sync", "google-drive-sync", getConnectedAppCardId("anki")]),
    )
    for (const section of [
      "cloud-sync",
      getConnectedAppCardId("maimemo"),
      "selection-toolbar-note-suggestion",
      "analytics",
      "beta-feature-cloudSync",
      "tts-read-frog-voice",
      "notebase-review",
      "mcp-connect",
      "subtitles-ai-quota",
      "built-in-ai-usage",
      "difficult-words-enable",
      "difficult-words-shortcut",
      "difficult-words-lookup-action",
      "difficult-words-levels",
      CUSTOM_ACTION_NOTEBASE_SECTION_ID,
    ]) {
      expect(sections).not.toContain(section)
    }
  })
})
