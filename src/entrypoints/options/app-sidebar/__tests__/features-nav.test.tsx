// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeAll, describe, expect, it } from "vitest"
import { SidebarProvider } from "@/components/ui/base-ui/sidebar"
import { TooltipProvider } from "@/components/ui/base-ui/tooltip"
import { ReadAndTranslateNav } from "../read-and-translate-nav"
import { SettingsNav } from "../settings-nav"
import { ToolsNav } from "../tools-nav"

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
})

function renderNavigation() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/page-translation"]}>
        <SidebarProvider>
          <TooltipProvider>
            <ReadAndTranslateNav />
            <ToolsNav />
            <SettingsNav />
          </TooltipProvider>
        </SidebarProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("translation navigation", () => {
  it("keeps the in-extension translation pages available", () => {
    renderNavigation()
    for (const route of ["page-translation", "video-subtitles", "input-translation"]) {
      expect(
        screen.getAllByRole("link").some((link) => link.getAttribute("href") === `/${route}`),
      ).toBe(true)
    }
    expect(screen.getByRole("link", { name: "options.tools.translationHub" })).toBeInTheDocument()
  })

  it.skipIf(!__PURE_BUILD__)("removes the official PDF service link from Pure", () => {
    renderNavigation()
    expect(screen.queryByText("options.tools.pdfTranslation")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: "options.difficultWords.title" }),
    ).not.toBeInTheDocument()
    expect(
      screen
        .getAllByRole("link")
        .some((link) => link.getAttribute("href")?.match(/file-translation|usage/)),
    ).toBe(false)
  })

  it.skipIf(__PURE_BUILD__)("retains the official file reader and usage links", () => {
    renderNavigation()
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
      expect.arrayContaining(["/usage", "/file-translation"]),
    )
  })
})
