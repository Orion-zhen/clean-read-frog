import type { Plugin } from "vite"
import type { BuildOutput } from "wxt"
import { access, readFile, readdir } from "node:fs/promises"
import path from "node:path"

export const PURE_EXCLUDED_ENTRYPOINTS = new Set(["guide", "partner-bridge", "ebook-section"])

const FORBIDDEN_SOURCE_MODULE_PATTERNS = [
  "/node_modules/posthog-js/",
  "/src/entrypoints/background/analytics.ts",
  "/src/entrypoints/background/analytics-feature-cache.ts",
  "/src/utils/auth/",
  "/src/utils/orpc/",
  "/src/utils/error-action.ts",
  "/src/utils/blog.ts",
  "/src/entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx",
  "/src/entrypoints/background/hosted-ai-status.ts",
  "/src/entrypoints/background/notebase-pending-save.ts",
  "/src/utils/subtitles/ai/",
  "/src/entrypoints/background/difficult-words.ts",
  "/src/entrypoints/options/pages/usage/",
  "/src/entrypoints/content-runtime/selection/difficult-words/",
  "/src/utils/config/migration-scripts/v097-to-v098.ts",
  "/src/utils/config/migration-scripts/v122-to-v123.ts",
  "/src/utils/hosted-ai/upgrade-plan.ts",
  "/src/utils/survey-prompt.ts",
  "/src/entrypoints/background/site-rules-update.ts",
] as const

const PURE_GATEWAY_REPLACEMENTS = {
  "/src/entrypoints/background/site-rules-update.ts": `
    export const setUpSiteRulesUpdate = () => {};
  `,
  "/src/entrypoints/options/app-sidebar/survey-nav-item.tsx": `
    export const SurveyNavItem = () => null;
  `,
  "/src/entrypoints/content-runtime/selection/built-in-ai-prompt-dialog.tsx": `
    export const BuiltInAiPromptDialog = () => null;
  `,
  "/src/utils/content-runtime/built-in-ai-prompt.ts": `
    export const promptForBuiltInAiRefusal = async () => false;
  `,
  "/src/utils/hosted-ai/upgrade-plan.ts": `
    export const getBuiltInAiUpgradePlan = async () => null;
  `,
  "/src/utils/config/migration-scripts/v122-to-v123.ts": `
    export const migrate = (oldConfig) => oldConfig;
  `,
  "/src/entrypoints/options/pages/preference/user-experience/analytics.tsx": `
    export const AnalyticsItem = () => null;
  `,
  "/src/entrypoints/options/pages/selection-toolbar/actions/note-suggestion-items.tsx": `
    export const NoteSuggestionItems = () => null;
  `,
  "/src/components/ui/selection-popover/review-due-tab.tsx": `
    export const ReviewDueTab = () => null;
  `,
  "/src/components/custom-action/save-to-notebase-button.tsx": `
    export const SaveToNotebaseButton = () => null;
  `,
  "/src/components/custom-action/save-to-notebase-dialog-host.tsx": `
    export const SaveToNotebaseDialogHost = () => null;
  `,
  "/src/components/custom-action/notebase-limit-toast.ts": `
    export const showNotebaseLimitExceededToast = () => {};
  `,
  "/src/components/badges/plan-badge.tsx": `
    export const PlanBadge = () => null;
  `,
  "/src/entrypoints/options/app-sidebar/whats-new-footer.tsx": `
    export const WhatsNewFooter = () => null;
  `,
  "/src/entrypoints/popup/components/use-latest-blog-post.ts": `
    export const useLatestBlogPost = () => ({ hasNewPost: false, open: async () => {} });
  `,
  "/src/entrypoints/content-runtime/selection/difficult-words/index.tsx": `
    export const DifficultWords = () => null;
  `,
  "/src/entrypoints/background/difficult-words.ts": `
    export const setupDifficultWordsHandlers = () => {};
    export const clearDifficultWordsAccessCache = async () => {};
    export const noteDifficultWordsAccount = async () => {};
  `,
  "/src/utils/auth/safari-session.ts": `
    export const fetchWithSessionToken = (...args) => fetch(...args);
    export const onSessionCookiesChange = () => {};
  `,
  "/src/utils/subtitles/ai/ai-subtitles-context.ts": `
    export const resolveAiSubtitlesContext = () => null;
  `,
  "/src/entrypoints/options/pages/custom-actions/components/intro-video-button.tsx": `
    export const IntroVideoButton = () => null;
  `,
  "/src/entrypoints/background/analytics.ts": `
    export const captureFeatureUsedEventInBackground = async () => {};
    export const captureBuiltInAiPromptEventInBackground = async () => {};
  `,
  "/src/utils/auth/auth-client.ts": `
    const guest = { data: null, isPending: false, error: null };
    export const authClient = {
      useSession: () => guest,
      getSession: async () => ({ data: null, error: null }),
      signOut: async () => ({ data: null, error: null }),
    };
  `,
  "/src/utils/auth/host-permission.ts": `
    export const ACCOUNT_ORIGIN_PATTERNS = [];
    export const hasAccountHostPermission = async () => false;
    export const requestAccountHostPermission = async () => false;
  `,
  "/src/utils/orpc/client.ts": `
    const unavailable = (path) => new Proxy(
      () => { throw new Error(path + " is unavailable in the pure distribution"); },
      { get: (_target, property) => unavailable(path + "." + String(property)) },
    );
    export const orpcClient = unavailable("orpcClient");
    export const orpc = unavailable("orpc");
  `,
  "/src/utils/orpc/background-client.ts": `
    const unavailable = (path) => new Proxy(
      () => { throw new Error(path + " is unavailable in the pure distribution"); },
      { get: (_target, property) => unavailable(path + "." + String(property)) },
    );
    export const backgroundOrpcClient = unavailable("backgroundOrpcClient");
  `,
  "/src/utils/subtitles/ai/access-guard.ts": `
    export const ensureSignedIn = async () => false;
    export const ensureAiSubtitlesEntitled = async () => false;
    export const ensureAiSubtitlesAccess = async () => false;
  `,
  "/src/utils/subtitles/ai/request-ai-subtitles.ts": `
    export async function requestAiSubtitles() {
      throw new Error("AI subtitles are unavailable in the pure distribution");
    }
  `,
  "/src/utils/config/migration-scripts/v097-to-v098.ts": `
    export const migrate = (oldConfig) => oldConfig;
  `,
  "/src/entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx": `
    export const NotebaseConnectionField = () => null;
  `,
  "/src/utils/error-action.ts": `
    const unavailable = () => {
      throw new Error("Account and billing actions are unavailable in the pure distribution");
    };
    export const pricingUrl = unavailable;
    export const billingUrl = unavailable;
    export const logInUrl = unavailable;
    export const upgradeAction = unavailable;
    export const billingAction = unavailable;
    export const logInAction = unavailable;
  `,
  "/src/utils/subtitles/ai/entitlement.ts": `
    export const LAUNCH_BONUS_CUTOFF_AT = "";
    export const quotaResetAt = () => null;
    export const launchBonusCutoffLabel = () => null;
    export const formatQuotaDate = () => null;
  `,
} as const

const PURE_GATEWAY_ALLOWED_IMPORTER_PATTERNS: Record<
  keyof typeof PURE_GATEWAY_REPLACEMENTS,
  readonly string[]
> = {
  "/src/entrypoints/background/site-rules-update.ts": ["/src/entrypoints/background/index.ts"],
  "/src/entrypoints/options/app-sidebar/survey-nav-item.tsx": [
    "/src/entrypoints/options/app-sidebar/product-nav.tsx",
  ],
  "/src/entrypoints/content-runtime/selection/built-in-ai-prompt-dialog.tsx": [
    "/src/entrypoints/content-runtime/selection/app.tsx",
  ],
  "/src/utils/content-runtime/built-in-ai-prompt.ts": [
    "/src/entrypoints/content-runtime/host/translation-control/node-translation.ts",
    "/src/entrypoints/content-runtime/host/translation-control/page-translation.ts",
    "/src/entrypoints/content-runtime/selection/annotation/provider.tsx",
    "/src/entrypoints/content-runtime/selection/input-translation/use-input-translation.ts",
    "/src/utils/subtitles/built-in-ai-refusal.ts",
  ],
  "/src/utils/hosted-ai/upgrade-plan.ts": ["/src/utils/providers/provider-ref.ts"],
  "/src/utils/config/migration-scripts/v122-to-v123.ts": ["/src/utils/config/migration.ts"],
  "/src/entrypoints/options/pages/preference/user-experience/analytics.tsx": [
    "/src/entrypoints/options/pages/preference/user-experience/index.tsx",
  ],
  "/src/entrypoints/options/pages/selection-toolbar/actions/note-suggestion-items.tsx": [
    "/src/entrypoints/options/pages/selection-toolbar/actions/index.tsx",
  ],
  "/src/components/ui/selection-popover/review-due-tab.tsx": [
    "/src/components/custom-action/custom-action-panel.tsx",
    "/src/entrypoints/content-runtime/selection/selection-toolbar/custom-action-button/provider.tsx",
    "/src/entrypoints/subtitles.content/learning/word-lookup-card.tsx",
    "/src/entrypoints/content-runtime/selection/selection-toolbar/translate-button/provider.tsx",
  ],
  "/src/components/custom-action/save-to-notebase-button.tsx": [
    "/src/components/custom-action/custom-action-panel.tsx",
  ],
  "/src/components/custom-action/save-to-notebase-dialog-host.tsx": [
    "/src/entrypoints/content-runtime/selection/selection-toolbar/custom-action-button/provider.tsx",
    "/src/entrypoints/subtitles.content/learning/word-lookup-card.tsx",
  ],
  "/src/components/custom-action/notebase-limit-toast.ts": [
    "/src/components/custom-action/use-save-to-notebase.ts",
    "/src/components/custom-action/save-to-notebase-dialog-host.tsx",
  ],
  "/src/components/badges/plan-badge.tsx": [
    "/src/components/badges/upgrade-plan-badge.tsx",
    "/src/components/user-account-menu/shared.tsx",
  ],
  "/src/entrypoints/options/app-sidebar/whats-new-footer.tsx": [
    "/src/entrypoints/options/app-sidebar/index.tsx",
  ],
  "/src/entrypoints/popup/components/use-latest-blog-post.ts": [
    "/src/entrypoints/popup/components/more-menu.tsx",
  ],
  "/src/entrypoints/content-runtime/selection/difficult-words/index.tsx": [
    "/src/entrypoints/content-runtime/selection/app.tsx",
  ],
  "/src/entrypoints/background/difficult-words.ts": [
    "/src/entrypoints/background/index.ts",
    "/src/entrypoints/background/proxy-fetch.ts",
  ],
  "/src/utils/auth/safari-session.ts": ["/src/entrypoints/background/proxy-fetch.ts"],
  "/src/utils/subtitles/ai/ai-subtitles-context.ts": [
    "/src/entrypoints/subtitles.content/platforms/xcom/config.ts",
    "/src/entrypoints/subtitles.content/platforms/youtube/config.ts",
  ],
  "/src/entrypoints/options/pages/custom-actions/components/intro-video-button.tsx": [
    "/src/entrypoints/options/pages/custom-actions/custom-actions-config.tsx",
  ],
  "/src/entrypoints/background/analytics.ts": ["/src/entrypoints/background/feature-used-event.ts"],
  "/src/utils/auth/auth-client.ts": [
    "/src/components/llm-providers/use-hosted-ai-status.ts",
    "/src/components/user-account-menu/",
    "/src/utils/subtitles/ai/",
    "/src/entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx",
    "/src/entrypoints/options/pages/usage/ai-subtitles-usage/index.tsx",
    "/src/components/custom-action/save-to-notebase-button.tsx",
    "/src/components/custom-action/save-to-notebase-dialog-host.tsx",
    "/src/components/custom-action/use-save-to-notebase.ts",
  ],
  "/src/utils/auth/host-permission.ts": ["/src/components/user-account-menu/"],
  "/src/utils/orpc/client.ts": [
    "/src/components/llm-providers/use-hosted-ai-status.ts",
    "/src/components/user-account-menu/",
    "/src/utils/subtitles/ai/",
    "/src/entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx",
    "/src/entrypoints/options/pages/usage/ai-subtitles-usage/index.tsx",
    "/src/components/custom-action/save-to-notebase-button.tsx",
    "/src/components/custom-action/save-to-notebase-dialog-host.tsx",
    "/src/components/custom-action/use-save-to-notebase.ts",
  ],
  "/src/utils/orpc/background-client.ts": ["/src/entrypoints/background/background-stream.ts"],
  "/src/utils/config/migration-scripts/v097-to-v098.ts": ["/src/utils/config/migration.ts"],
  "/src/utils/subtitles/ai/access-guard.ts": [
    "/src/entrypoints/subtitles.content/adapter/subtitles-start-requests.ts",
    "/src/entrypoints/subtitles.content/ui/subtitles-settings-panel/components/request-ai-subtitles-item.tsx",
  ],
  "/src/utils/subtitles/ai/request-ai-subtitles.ts": ["/src/utils/subtitles/fetchers/ai/"],
  "/src/entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx":
    ["/src/entrypoints/options/pages/custom-actions/action-config-form/action-editor.tsx"],
  "/src/utils/error-action.ts": [
    "/src/utils/content/language.ts",
    "/src/utils/providers/provider-ref.ts",
    "/src/entrypoints/translation-hub/components/translation-card.tsx",
    "/src/entrypoints/background/background-stream.ts",
    "/src/utils/subtitles/ai/access-guard.ts",
    "/src/utils/subtitles/ai/request-ai-subtitles.ts",
    "/src/entrypoints/options/pages/usage/ai-subtitles-usage/index.tsx",
  ],
  "/src/utils/subtitles/ai/entitlement.ts": [
    "/src/entrypoints/options/pages/usage/ai-subtitles-usage/index.tsx",
  ],
}

function normalizeModuleId(moduleId: string): string {
  return moduleId.replaceAll("\\", "/")
}

function getGatewayEntry(
  moduleId: string,
): [keyof typeof PURE_GATEWAY_REPLACEMENTS, string] | undefined {
  const normalizedModuleId = normalizeModuleId(moduleId)
  return Object.entries(PURE_GATEWAY_REPLACEMENTS).find(([suffix]) =>
    normalizedModuleId.endsWith(suffix),
  ) as [keyof typeof PURE_GATEWAY_REPLACEMENTS, string] | undefined
}

function getGatewayReplacement(moduleId: string): string | undefined {
  return getGatewayEntry(moduleId)?.[1]
}

function isUnreplacedOfficialServiceModule(moduleId: string): boolean {
  const normalizedModuleId = normalizeModuleId(moduleId)
  return (
    getGatewayReplacement(normalizedModuleId) === undefined &&
    FORBIDDEN_SOURCE_MODULE_PATTERNS.some((pattern) => normalizedModuleId.includes(pattern))
  )
}

/**
 * Replace background services that have unavoidable shared imports, then fail the build if any
 * account/cloud gateway contributes rendered code. A newly added member feature therefore either
 * tree-shakes automatically or stops the pure build instead of silently shipping.
 */
export function createPureServiceBoundaryPlugin(projectRoot: string): Plugin {
  const backgroundServices = path.resolve(projectRoot, "src/pure/background-services.ts")

  return {
    name: "pure-service-boundary",
    enforce: "pre",
    load(moduleId) {
      if (
        normalizeModuleId(moduleId).includes(
          "/src/assets/providers/read-frog-provider.png?url&no-inline",
        )
      ) {
        return 'export default "";'
      }
      return getGatewayReplacement(moduleId)
    },
    resolveId(source, importer) {
      if (
        importer?.replaceAll("\\", "/").includes("/src/entrypoints/background/") &&
        (source === "./hosted-ai-status" || source === "./notebase-pending-save")
      ) {
        return backgroundServices
      }
      return undefined
    },
    generateBundle(_options, bundle) {
      const unexpectedGatewayImporters = [...this.getModuleIds()].flatMap((moduleId) => {
        const gatewayEntry = getGatewayEntry(moduleId)
        if (!gatewayEntry) return []

        const [gatewaySuffix] = gatewayEntry
        const allowedPatterns = PURE_GATEWAY_ALLOWED_IMPORTER_PATTERNS[gatewaySuffix]
        const moduleInfo = this.getModuleInfo(moduleId)
        const importers = [
          ...(moduleInfo?.importers ?? []),
          ...(moduleInfo?.dynamicImporters ?? []),
        ]
        return importers
          .map(normalizeModuleId)
          .filter((importer) => !allowedPatterns.some((pattern) => importer.includes(pattern)))
          .map((importer) => `${importer} -> ${gatewaySuffix}`)
      })

      if (unexpectedGatewayImporters.length > 0) {
        throw new Error(
          `Pure build found new account/cloud gateway importers that need an explicit pure adapter:\n${[
            ...new Set(unexpectedGatewayImporters),
          ].join("\n")}`,
        )
      }

      const renderedOfficialModules = Object.values(bundle).flatMap((output) => {
        if (output.type !== "chunk") return []
        return Object.entries(output.modules)
          .filter(
            ([moduleId, rendered]) =>
              isUnreplacedOfficialServiceModule(moduleId) && rendered.renderedLength > 0,
          )
          .map(([moduleId]) => moduleId)
      })

      if (renderedOfficialModules.length > 0) {
        throw new Error(
          `Pure build rendered official service modules:\n${[
            ...new Set(renderedOfficialModules),
          ].join("\n")}`,
        )
      }
    },
  }
}

/**
 * Vite resolves URL imports before tree-shaking and otherwise emits orphaned provider logos.
 * Prune unreferenced image assets without touching styles, fonts, or other build artifacts.
 */
export function createPureUnusedAssetPruner(): Plugin {
  return {
    name: "pure-unused-asset-pruner",
    apply: "build",
    generateBundle(_options, bundle) {
      const emittedText = Object.values(bundle)
        .map((output) => {
          if (output.type === "chunk") return output.code
          return typeof output.source === "string" ? output.source : ""
        })
        .join("\n")

      for (const [fileName, output] of Object.entries(bundle)) {
        if (
          output.type === "asset" &&
          fileName.startsWith("assets/") &&
          /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(fileName) &&
          !emittedText.includes(path.posix.basename(fileName))
        ) {
          delete bundle[fileName]
        }
      }
    },
  }
}

export async function assertHtmlAssetReferences(outputDir: string): Promise<void> {
  const htmlFiles = (await readdir(outputDir, { recursive: true })).filter((fileName) =>
    fileName.endsWith(".html"),
  )
  const missingReferences: string[] = []

  await Promise.all(
    htmlFiles.map(async (htmlFile) => {
      const htmlPath = path.resolve(outputDir, htmlFile)
      const html = await readFile(htmlPath, "utf8")
      const references = [...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)].flatMap((match) =>
        match[1] ? [match[1]] : [],
      )

      await Promise.all(
        references.map(async (reference) => {
          if (/^(?:[a-z]+:|\/\/|#)/i.test(reference)) return

          const cleanReference = reference.split(/[?#]/, 1)[0]
          if (!cleanReference) return

          const referencedPath = reference.startsWith("/")
            ? path.resolve(outputDir, `.${cleanReference}`)
            : path.resolve(path.dirname(htmlPath), cleanReference)

          try {
            await access(referencedPath)
          } catch {
            missingReferences.push(`${htmlFile} -> ${reference}`)
          }
        }),
      )
    }),
  )

  if (missingReferences.length > 0) {
    throw new Error(
      `Build output contains missing HTML asset references:\n${missingReferences.sort().join("\n")}`,
    )
  }
}

export function assertPureBuildOutput(output: BuildOutput): void {
  const permissions = output.manifest.permissions ?? []
  if (permissions.includes("cookies")) {
    throw new Error("Pure build unexpectedly contains the cookies permission")
  }

  const contentScriptFiles = (output.manifest.content_scripts ?? []).flatMap(
    (contentScript) => contentScript.js ?? [],
  )
  if (
    contentScriptFiles.some((file) =>
      PURE_EXCLUDED_ENTRYPOINTS.has(path.posix.basename(file, ".js")),
    )
  ) {
    throw new Error("Pure build unexpectedly contains an official-only content script")
  }
}
