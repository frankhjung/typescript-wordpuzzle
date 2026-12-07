/**
 * @vitest-environment happy-dom
 */

/**
 * Tests for web UI DOM rendering, in-place updates, and focus preservation.
 */

import { describe, expect, it } from "vitest"
import { initialModel, update } from "../src/web/model.js"
import { renderApp, updateAppView } from "../src/web/view.js"

describe("web UI view and focus preservation", () => {
  it("renders the initial app shell into the DOM", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    expect(shell.querySelector("h1")?.textContent).toBe("Word Puzzle Solver")
    expect(shell.querySelector("#input-mandatory")).not.toBeNull()
    expect(shell.querySelector("#input-other-letters")).not.toBeNull()
    expect(shell.querySelector("#input-size")).not.toBeNull()
    expect(shell.querySelector("#btn-solve")).not.toBeNull()
  })

  it("preserves focus and cursor position in other-letters input", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    const othersInput = shell.querySelector<HTMLInputElement>(
      "#input-other-letters",
    )
    expect(othersInput).not.toBeNull()
    if (othersInput === null) return

    // Focus the input
    othersInput.focus()
    expect(document.activeElement).toBe(othersInput)

    // Simulate typing first character 'a'
    othersInput.value = "a"
    othersInput.setSelectionRange(1, 1)
    dispatch({ type: "set_other_letters", raw: "a" })
    updateAppView(shell, currentModel, dispatch)

    // Verify focus remains on the input and selection is preserved
    expect(document.activeElement).toBe(othersInput)
    expect(othersInput.selectionStart).toBe(1)
    expect(othersInput.selectionEnd).toBe(1)

    // Simulate typing second character 'd'
    othersInput.value = "ad"
    othersInput.setSelectionRange(2, 2)
    dispatch({ type: "set_other_letters", raw: "ad" })
    updateAppView(shell, currentModel, dispatch)

    expect(document.activeElement).toBe(othersInput)
    expect(othersInput.selectionStart).toBe(2)
    expect(othersInput.selectionEnd).toBe(2)

    // Simulate typing remaining letters 'evrsoi'
    othersInput.value = "adevrsoi"
    othersInput.setSelectionRange(8, 8)
    dispatch({ type: "set_other_letters", raw: "adevrsoi" })
    updateAppView(shell, currentModel, dispatch)

    expect(document.activeElement).toBe(othersInput)
    expect(othersInput.value).toBe("adevrsoi")
    expect(othersInput.selectionStart).toBe(8)
    expect(othersInput.selectionEnd).toBe(8)

    document.body.removeChild(shell)
  })

  it("preserves focus and sanitises uppercase input", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    const othersInput = shell.querySelector<HTMLInputElement>(
      "#input-other-letters",
    )
    expect(othersInput).not.toBeNull()
    if (othersInput === null) return

    othersInput.focus()
    othersInput.value = "A"
    othersInput.setSelectionRange(1, 1)
    dispatch({ type: "set_other_letters", raw: "A" })
    updateAppView(shell, currentModel, dispatch)

    expect(document.activeElement).toBe(othersInput)
    expect(othersInput.value).toBe("a")
    expect(othersInput.selectionStart).toBe(1)
    expect(othersInput.selectionEnd).toBe(1)

    document.body.removeChild(shell)
  })

  it("updates results pane on solve without destroying input elements", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    const mandInput = shell.querySelector<HTMLInputElement>("#input-mandatory")
    const othersInput = shell.querySelector<HTMLInputElement>(
      "#input-other-letters",
    )
    expect(mandInput).not.toBeNull()
    expect(othersInput).not.toBeNull()

    // Load dictionary
    dispatch({
      type: "got_dictionary_content",
      content: "discover\ndivorce\ndivorces\nsidecar\nvaricose\nviscera\n",
    })
    updateAppView(shell, currentModel, dispatch)

    // Fill form
    dispatch({ type: "set_mandatory", raw: "c" })
    dispatch({ type: "set_other_letters", raw: "adevrsoi" })
    dispatch({ type: "set_size", raw: "7" })
    dispatch({ type: "toggle_repeats", enabled: false })
    dispatch({ type: "submit" })
    updateAppView(shell, currentModel, dispatch)

    // Form inputs should be the exact same DOM node instances
    expect(shell.querySelector("#input-mandatory")).toBe(mandInput)
    expect(shell.querySelector("#input-other-letters")).toBe(othersInput)

    // Results should display solved words
    const chips = shell.querySelectorAll(".word-chip")
    expect(chips.length).toBe(6)

    document.body.removeChild(shell)
  })

  it("links inputs to hints with aria-describedby without aria-label", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)

    const fields = [
      ["#input-mandatory", "input-mandatory-hint"],
      ["#input-other-letters", "input-other-letters-hint"],
      ["#input-size", "input-size-hint"],
      ["#toggle-repeats", "toggle-repeats-hint"],
    ] as const

    for (const [selector, hintId] of fields) {
      const control = shell.querySelector(selector)
      expect(control).not.toBeNull()
      expect(control?.getAttribute("aria-describedby")).toBe(hintId)
      expect(control?.hasAttribute("aria-label")).toBe(false)
      expect(shell.querySelector(`#${hintId}`)).not.toBeNull()
    }
  })

  it("uses text inputmode numeric for size and preserves selection", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    const sizeInput = shell.querySelector<HTMLInputElement>("#input-size")
    expect(sizeInput).not.toBeNull()
    if (sizeInput === null) return

    expect(sizeInput.type).toBe("text")
    expect(sizeInput.getAttribute("inputmode")).toBe("numeric")

    sizeInput.focus()
    sizeInput.value = "7a"
    sizeInput.setSelectionRange(1, 1)
    dispatch({ type: "set_size", raw: "7a" })
    updateAppView(shell, currentModel, dispatch)

    expect(document.activeElement).toBe(sizeInput)
    expect(sizeInput.value).toBe("7")
    expect(sizeInput.selectionStart).toBe(1)

    document.body.removeChild(shell)
  })

  it("preserves results pane and live region while typing in inputs", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    dispatch({
      type: "got_dictionary_content",
      content: "discover\ndivorce\n",
    })
    updateAppView(shell, currentModel, dispatch)

    const resultsContentBefore = shell.querySelector(".results-pane")
    const announcer = shell.querySelector("#status-announcer")
    expect(resultsContentBefore).not.toBeNull()
    expect(announcer?.textContent).toBe("Dictionary ready. Ready to solve.")

    dispatch({ type: "set_mandatory", raw: "c" })
    updateAppView(shell, currentModel, dispatch)

    expect(shell.querySelector(".results-pane")).toBe(resultsContentBefore)
    expect(announcer?.textContent).toBe("Dictionary ready. Ready to solve.")

    document.body.removeChild(shell)
  })

  it("focuses error summary and updates aria-describedby on submit", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    document.body.appendChild(shell)

    dispatch({ type: "got_dictionary_content", content: "discover\n" })
    updateAppView(shell, currentModel, dispatch)

    dispatch({ type: "submit" })
    updateAppView(shell, currentModel, dispatch)

    const summary = shell.querySelector<HTMLElement>(
      "#validation-error-summary",
    )
    expect(summary).not.toBeNull()
    expect(summary?.getAttribute("role")).toBe("alert")
    expect(summary?.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(summary)

    const mandInput = shell.querySelector("#input-mandatory")
    expect(mandInput?.getAttribute("aria-describedby")).toBe(
      "input-mandatory-hint validation-error-summary",
    )

    document.body.removeChild(shell)
  })

  it("renders word chips in a semantic list and updates status", () => {
    let currentModel = initialModel
    const dispatch = (msg: Parameters<typeof update>[1]): void => {
      currentModel = update(currentModel, msg)
    }

    const shell = renderApp(currentModel, dispatch)
    dispatch({
      type: "got_dictionary_content",
      content: "discover\ndivorce\ndivorces\nsidecar\nvaricose\nviscera\n",
    })
    dispatch({ type: "set_mandatory", raw: "c" })
    dispatch({ type: "set_other_letters", raw: "adevrsoi" })
    dispatch({ type: "set_size", raw: "7" })
    dispatch({ type: "toggle_repeats", enabled: false })
    dispatch({ type: "submit" })
    updateAppView(shell, currentModel, dispatch)

    const resultsHeading = shell.querySelector("h2.results-count")
    expect(resultsHeading?.textContent).toBe("Found 6 words")

    const groupHeadings = shell.querySelectorAll("h3.word-group-title")
    expect(groupHeadings.length).toBeGreaterThan(0)

    const chipLists = shell.querySelectorAll("ul.chips-container[role='list']")
    expect(chipLists.length).toBe(groupHeadings.length)

    const listChips = shell.querySelectorAll(
      "ul.chips-container > li .word-chip",
    )
    expect(listChips.length).toBe(6)

    const announcer = shell.querySelector("#status-announcer")
    expect(announcer?.getAttribute("role")).toBe("status")
    expect(announcer?.textContent).toBe("Found 6 words.")
  })

  it("renders an accessible progress element while loading dictionary", () => {
    const loadingModel = {
      ...initialModel,
      dictionary: { type: "loading" } as const,
    }
    const dispatch = (): void => {}

    const shell = renderApp(loadingModel, dispatch)
    const progress = shell.querySelector("progress.loading-progress")
    expect(progress).not.toBeNull()
    expect(progress?.getAttribute("aria-label")).toBe("Loading dictionary")
  })
})
