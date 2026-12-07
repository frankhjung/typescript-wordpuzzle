/**
 * Pure, accessible DOM rendering functions for the web user interface.
 * Implements layout, form controls, error badges, status cards, and word chips.
 */

import { formatValidationError } from "../validation.js"
import { DictionaryStatus, SolverOutcome, WebModel, WebMsg } from "./model.js"
import {
  affectsMandatory,
  affectsOtherLetters,
  affectsSize,
} from "./validation.js"

interface ResultsSnapshot {
  readonly dictionary: DictionaryStatus
  readonly outcome: SolverOutcome
}

const renderedResultsState = new WeakMap<HTMLElement, ResultsSnapshot>()

const VALIDATION_SUMMARY_ID = "validation-error-summary"
const STATUS_ANNOUNCER_ID = "status-announcer"

/**
 * Sets aria-describedby on an input control to link its hint and, when invalid,
 * the validation error summary.
 */
function setInputDescribedBy(
  input: HTMLInputElement,
  hintId: string,
  invalid: boolean,
): void {
  const describedBy = invalid ? `${hintId} ${VALIDATION_SUMMARY_ID}` : hintId
  input.setAttribute("aria-describedby", describedBy)
}

/**
 * Updates the solve submit button disabled state and inner content.
 */
function updateSubmitButton(
  submitBtn: HTMLButtonElement,
  isDictLoading: boolean,
): void {
  submitBtn.disabled = isDictLoading
  if (isDictLoading) {
    const loadingSpan = document.createElement("span")
    loadingSpan.className = "btn-loading-content"

    const spinner = document.createElement("span")
    spinner.className = "spinner"
    spinner.setAttribute("aria-hidden", "true")

    loadingSpan.appendChild(spinner)
    loadingSpan.appendChild(document.createTextNode("Loading Dictionary..."))
    submitBtn.replaceChildren(loadingSpan)
  } else {
    submitBtn.replaceChildren(document.createTextNode("Solve Puzzle"))
  }
}

/**
 * Synchronizes a text input control's validation styling, ARIA state, and
 * text value while preserving active focus and selection range.
 */
function syncTextInput(
  shell: HTMLElement,
  config: {
    readonly id: string
    readonly value: string
    readonly invalid: boolean
  },
): void {
  const input = shell.querySelector<HTMLInputElement>(`#${config.id}`)
  if (input === null) {
    return
  }

  input.className = config.invalid ? "form-input input-error" : "form-input"
  input.setAttribute("aria-invalid", config.invalid ? "true" : "false")
  setInputDescribedBy(input, `${config.id}-hint`, config.invalid)

  if (document.activeElement === input) {
    if (input.value !== config.value) {
      const start = input.selectionStart
      const end = input.selectionEnd
      input.value = config.value
      if (start !== null && end !== null) {
        input.setSelectionRange(start, end)
      }
    }
  } else {
    input.value = config.value
  }
}

/**
 * Formats a concise status message for the persistent polite live region.
 */
function formatStatusAnnouncement(model: WebModel): string {
  if (model.dictionary.type !== "success") {
    return ""
  }

  if (model.outcome.type === "not_solved") {
    return "Dictionary ready. Ready to solve."
  }

  if (model.outcome.type === "invalid") {
    return ""
  }

  const totalCount = model.outcome.groups.reduce(
    (acc, g) => acc + g.words.length,
    0,
  )
  if (totalCount === 0) {
    return "No words found."
  }

  const wordLabel = totalCount === 1 ? "word" : "words"
  return `Found ${totalCount} ${wordLabel}.`
}

/**
 * Creates an accessible form input control group.
 */
function createField(config: {
  readonly id: string
  readonly label: string
  readonly hint: string
  readonly required: boolean
  readonly invalid: boolean
  readonly inputElement: HTMLInputElement
}): HTMLElement {
  const group = document.createElement("div")
  group.className = "form-group"

  const label = document.createElement("label")
  label.htmlFor = config.id
  label.className = "form-label"
  label.textContent = config.label

  if (config.required) {
    const indicator = document.createElement("span")
    indicator.className = "required-indicator"
    indicator.setAttribute("aria-hidden", "true")
    indicator.textContent = " *"
    label.appendChild(indicator)
  }

  const hintId = `${config.id}-hint`
  const input = config.inputElement
  input.id = config.id
  input.className = config.invalid ? "form-input input-error" : "form-input"
  input.setAttribute("aria-invalid", config.invalid ? "true" : "false")
  setInputDescribedBy(input, hintId, config.invalid)

  const hint = document.createElement("small")
  hint.id = hintId
  hint.className = "form-hint"
  hint.textContent = config.hint

  group.appendChild(label)
  group.appendChild(input)
  group.appendChild(hint)

  return group
}

/**
 * Creates a status card element with a level-2 heading and description.
 */
function createStatusCard(
  variantClass: string,
  titleText: string,
  descText: string,
): HTMLElement {
  const card = document.createElement("div")
  card.className = `status-card ${variantClass}`

  const title = document.createElement("h2")
  title.className = "status-title"
  title.textContent = titleText

  const desc = document.createElement("p")
  desc.className = "status-desc"
  desc.textContent = descText

  card.appendChild(title)
  card.appendChild(desc)
  return card
}

/**
 * Renders an accessible word chip badge with bold teal mandatory letter
 * highlighting.
 * Pure function with referential transparency.
 *
 * @param mandatory - The mandatory single character to highlight.
 * @param word - The solution word string.
 * @returns HTMLSpanElement containing the styled chip badge.
 * @example
 * ```ts
 * const chip = renderWordChip("c", "discover")
 * ```
 */
export function renderWordChip(mandatory: string, word: string): HTMLElement {
  const chip = document.createElement("span")
  chip.className = "word-chip"

  const parts = word.split(mandatory)
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (part !== undefined && part.length > 0) {
      chip.appendChild(document.createTextNode(part))
    }
    if (i < parts.length - 1) {
      const strong = document.createElement("strong")
      strong.className = "char-mandatory"
      strong.textContent = mandatory
      chip.appendChild(strong)
    }
  }

  return chip
}

/**
 * Renders the puzzle input form pane.
 *
 * @param model - Current application state snapshot.
 * @param dispatch - Message dispatcher to trigger state transitions.
 * @returns The constructed puzzle form element.
 */
export function renderForm(
  model: WebModel,
  dispatch: (msg: WebMsg) => void,
): HTMLElement {
  const form = document.createElement("form")
  form.className = "puzzle-form"
  form.noValidate = true

  form.addEventListener("submit", (e) => {
    e.preventDefault()
    dispatch({ type: "submit" })
  })

  const title = document.createElement("h2")
  title.className = "form-title"
  title.textContent = "Puzzle Input"
  form.appendChild(title)

  const fieldset = document.createElement("fieldset")
  fieldset.className = "form-fieldset"

  const legend = document.createElement("legend")
  legend.className = "visually-hidden"
  legend.textContent = "Letter Constraints"
  fieldset.appendChild(legend)

  const formRow = document.createElement("div")
  formRow.className = "form-row"

  const activeErrors =
    model.outcome.type === "invalid" ? model.outcome.errors : []

  // Mandatory letter input
  const mandInput = document.createElement("input")
  mandInput.name = "mandatory"
  mandInput.type = "text"
  mandInput.value = model.form.mandatory
  mandInput.maxLength = 1
  mandInput.required = true
  mandInput.placeholder = "e.g. c"
  mandInput.autocomplete = "off"
  mandInput.setAttribute("autocorrect", "off")
  mandInput.setAttribute("autocapitalize", "none")
  mandInput.setAttribute("spellcheck", "false")
  mandInput.setAttribute("inputmode", "text")
  mandInput.setAttribute("enterkeyhint", "next")
  mandInput.addEventListener("input", () => {
    dispatch({ type: "set_mandatory", raw: mandInput.value })
  })

  const mandField = createField({
    id: "input-mandatory",
    label: "Mandatory Letter",
    hint: "Single lowercase letter ('a' to 'z').",
    required: true,
    invalid: activeErrors.some(affectsMandatory),
    inputElement: mandInput,
  })
  formRow.appendChild(mandField)

  // Other letters input
  const othersInput = document.createElement("input")
  othersInput.name = "otherLetters"
  othersInput.type = "text"
  othersInput.value = model.form.otherLetters
  othersInput.maxLength = 8
  othersInput.required = true
  othersInput.placeholder = "e.g. adevrsoi"
  othersInput.autocomplete = "off"
  othersInput.setAttribute("autocorrect", "off")
  othersInput.setAttribute("autocapitalize", "none")
  othersInput.setAttribute("spellcheck", "false")
  othersInput.setAttribute("inputmode", "text")
  othersInput.setAttribute("enterkeyhint", "next")
  othersInput.addEventListener("input", () => {
    dispatch({ type: "set_other_letters", raw: othersInput.value })
  })

  const othersField = createField({
    id: "input-other-letters",
    label: "Other Letters",
    hint: "3 to 8 additional unique letters to complete pool.",
    required: true,
    invalid: activeErrors.some(affectsOtherLetters),
    inputElement: othersInput,
  })
  formRow.appendChild(othersField)

  // Word size input
  const sizeInput = document.createElement("input")
  sizeInput.name = "size"
  sizeInput.type = "text"
  sizeInput.value = model.form.size
  sizeInput.maxLength = 2
  sizeInput.pattern = "[4-9]"
  sizeInput.setAttribute("inputmode", "numeric")
  sizeInput.setAttribute("enterkeyhint", "go")
  sizeInput.addEventListener("input", () => {
    dispatch({ type: "set_size", raw: sizeInput.value })
  })

  const sizeField = createField({
    id: "input-size",
    label: "Minimum Word Size",
    hint: "Length between 4 and 9.",
    required: false,
    invalid: activeErrors.some(affectsSize),
    inputElement: sizeInput,
  })
  formRow.appendChild(sizeField)

  fieldset.appendChild(formRow)

  // Repeats checkbox
  const checkboxGroup = document.createElement("div")
  checkboxGroup.className = "form-group-checkbox"

  const checkboxLabel = document.createElement("label")
  checkboxLabel.htmlFor = "toggle-repeats"
  checkboxLabel.className = "checkbox-label"

  const checkboxInput = document.createElement("input")
  checkboxInput.id = "toggle-repeats"
  checkboxInput.name = "repeats"
  checkboxInput.type = "checkbox"
  checkboxInput.className = "checkbox-input"
  checkboxInput.checked = model.form.repeats
  checkboxInput.setAttribute("aria-describedby", "toggle-repeats-hint")
  checkboxInput.addEventListener("change", () => {
    dispatch({ type: "toggle_repeats", enabled: checkboxInput.checked })
  })

  const checkboxText = document.createElement("span")
  checkboxText.className = "checkbox-text"
  checkboxText.textContent = "Allow repeating letters?"

  checkboxLabel.appendChild(checkboxInput)
  checkboxLabel.appendChild(checkboxText)

  const checkboxHint = document.createElement("small")
  checkboxHint.id = "toggle-repeats-hint"
  checkboxHint.className = "form-hint"
  checkboxHint.textContent =
    "Permits letters to be reused without length limit (e.g. Spelling Bee)."

  checkboxGroup.appendChild(checkboxLabel)
  checkboxGroup.appendChild(checkboxHint)
  fieldset.appendChild(checkboxGroup)

  form.appendChild(fieldset)

  // Actions
  const formActions = document.createElement("div")
  formActions.className = "form-actions"

  const submitBtn = document.createElement("button")
  submitBtn.id = "btn-solve"
  submitBtn.type = "submit"
  submitBtn.className = "btn-primary"
  updateSubmitButton(submitBtn, model.dictionary.type === "loading")

  formActions.appendChild(submitBtn)
  form.appendChild(formActions)

  return form
}

/**
 * Renders the results pane displaying dictionary status, error summaries, or
 * matched word cards.
 *
 * @param model - Current application state snapshot.
 * @param dispatch - Message dispatcher to trigger state transitions.
 * @returns The constructed results pane container element.
 */
export function renderResults(
  model: WebModel,
  dispatch: (msg: WebMsg) => void,
): HTMLElement {
  const container = document.createElement("div")
  container.className = "results-pane"

  if (model.dictionary.type === "not_asked") {
    container.appendChild(
      createStatusCard(
        "status-empty",
        "Dictionary Ready",
        "Dictionary will load upon initialization.",
      ),
    )
    return container
  }

  if (model.dictionary.type === "loading") {
    const card = createStatusCard(
      "status-loading",
      "Loading Dictionary",
      "Downloading and indexing candidate word list in browser...",
    )
    const progress = document.createElement("progress")
    progress.className = "loading-progress"
    progress.setAttribute("aria-label", "Loading dictionary")
    card.prepend(progress)
    container.appendChild(card)
    return container
  }

  if (model.dictionary.type === "failure") {
    const alert = document.createElement("div")
    alert.className = "alert alert-error alert-banner"
    alert.setAttribute("role", "alert")

    const icon = document.createElement("div")
    icon.className = "alert-icon"
    icon.setAttribute("aria-hidden", "true")
    icon.textContent = "!"

    const body = document.createElement("div")
    body.className = "alert-body"

    const title = document.createElement("h2")
    title.className = "alert-title"
    title.textContent = "Dictionary Failed to Load"

    const desc = document.createElement("p")
    desc.className = "alert-desc"
    desc.textContent = model.dictionary.message

    body.appendChild(title)
    body.appendChild(desc)

    const retryBtn = document.createElement("button")
    retryBtn.id = "btn-retry"
    retryBtn.type = "button"
    retryBtn.className = "btn-secondary"
    retryBtn.textContent = "Retry Download"
    retryBtn.addEventListener("click", () => {
      dispatch({ type: "retry" })
    })

    alert.appendChild(icon)
    alert.appendChild(body)
    alert.appendChild(retryBtn)
    container.appendChild(alert)
    return container
  }

  // Dictionary is ready: render solver outcome
  if (model.outcome.type === "not_solved") {
    container.appendChild(
      createStatusCard(
        "status-empty",
        "Ready to Solve",
        "Configure mandatory letter and allowed letters, then press Solve.",
      ),
    )
    return container
  }

  if (model.outcome.type === "invalid") {
    const alert = document.createElement("div")
    alert.id = VALIDATION_SUMMARY_ID
    alert.className = "alert alert-error"
    alert.tabIndex = -1
    alert.setAttribute("role", "alert")

    const title = document.createElement("h2")
    title.className = "alert-title"
    title.textContent = "Validation Errors"

    const list = document.createElement("ul")
    list.className = "error-list"

    for (const err of model.outcome.errors) {
      const li = document.createElement("li")
      li.textContent = formatValidationError(err)
      list.appendChild(li)
    }

    alert.appendChild(title)
    alert.appendChild(list)
    container.appendChild(alert)
    return container
  }

  // Solved outcome
  const groups = model.outcome.groups
  const totalCount = groups.reduce((acc, g) => acc + g.words.length, 0)

  if (totalCount === 0) {
    container.appendChild(
      createStatusCard(
        "status-no-results",
        "No Words Found",
        "No words in dictionary match the specified criteria.",
      ),
    )
    return container
  }

  const resultsContainer = document.createElement("div")
  resultsContainer.className = "results-container"

  const header = document.createElement("div")
  header.className = "results-header"

  const countHeading = document.createElement("h2")
  countHeading.className = "results-count"
  const wordLabel = totalCount === 1 ? "word" : "words"
  countHeading.textContent = `Found ${totalCount} ${wordLabel}`
  header.appendChild(countHeading)
  resultsContainer.appendChild(header)

  const groupsList = document.createElement("div")
  groupsList.className = "word-groups-list"

  const mandatoryChar = model.outcome.puzzle.mandatory

  for (const group of groups) {
    const card = document.createElement("div")
    card.className = "word-group-card"

    const groupTitle = document.createElement("h3")
    groupTitle.className = "word-group-title"
    const count = group.words.length
    groupTitle.textContent = `${group.length}-Letter Words (${count})`
    card.appendChild(groupTitle)

    const chipsContainer = document.createElement("ul")
    chipsContainer.className = "chips-container"
    chipsContainer.setAttribute("role", "list")

    for (const word of group.words) {
      const li = document.createElement("li")
      li.appendChild(renderWordChip(mandatoryChar, word))
      chipsContainer.appendChild(li)
    }

    card.appendChild(chipsContainer)
    groupsList.appendChild(card)
  }

  resultsContainer.appendChild(groupsList)
  container.appendChild(resultsContainer)
  return container
}

/**
 * Renders the full application shell.
 * Pure function with referential transparency.
 *
 * @param model - Current application state snapshot.
 * @param dispatch - Message dispatcher to trigger state transitions.
 * @returns Fully constructed root application HTMLElement.
 * @example
 * ```ts
 * const root = renderApp(model, dispatch)
 * ```
 */
export function renderApp(
  model: WebModel,
  dispatch: (msg: WebMsg) => void,
): HTMLElement {
  const shell = document.createElement("div")
  shell.className = "app-shell"

  // Header
  const header = document.createElement("header")
  header.className = "app-header"

  const headerInner = document.createElement("div")
  headerInner.className = "header-inner"

  const title = document.createElement("h1")
  title.className = "app-title"
  title.textContent = "Word Puzzle Solver"

  headerInner.appendChild(title)
  header.appendChild(headerInner)
  shell.appendChild(header)

  // Main
  const main = document.createElement("main")
  main.className = "app-main"

  const layout = document.createElement("div")
  layout.className = "layout-container"

  const formPane = document.createElement("div")
  formPane.className = "pane-form"
  formPane.appendChild(renderForm(model, dispatch))

  const resultsPane = document.createElement("div")
  resultsPane.className = "pane-results"
  resultsPane.appendChild(renderResults(model, dispatch))

  layout.appendChild(formPane)
  layout.appendChild(resultsPane)
  main.appendChild(layout)
  shell.appendChild(main)

  // Persistent status live region
  const announcer = document.createElement("div")
  announcer.id = STATUS_ANNOUNCER_ID
  announcer.className = "visually-hidden"
  announcer.setAttribute("role", "status")
  announcer.setAttribute("aria-live", "polite")
  announcer.setAttribute("aria-atomic", "true")
  announcer.textContent = formatStatusAnnouncement(model)
  shell.appendChild(announcer)

  // Footer
  const footer = document.createElement("footer")
  footer.className = "app-footer"

  const footerText = document.createElement("p")
  footerText.appendChild(document.createTextNode("Ported from the "))

  const repoLink = document.createElement("a")
  repoLink.href = "https://github.com/frankhjung/haskell-wordpuzzle"
  repoLink.target = "_blank"
  repoLink.rel = "noopener noreferrer"
  repoLink.textContent = "Haskell Word Puzzle Solver"

  footerText.appendChild(repoLink)
  footerText.appendChild(document.createTextNode(" · Built with TypeScript"))

  footer.appendChild(footerText)
  shell.appendChild(footer)

  renderedResultsState.set(shell, {
    dictionary: model.dictionary,
    outcome: model.outcome,
  })

  return shell
}

/**
 * Updates an already-mounted application DOM tree in place.
 * Preserves active input elements, selection ranges, and keyboard focus.
 *
 * @param shell - The root .app-shell HTMLElement.
 * @param model - Current application state snapshot.
 * @param dispatch - Message dispatcher to trigger state transitions.
 */
export function updateAppView(
  shell: HTMLElement,
  model: WebModel,
  dispatch: (msg: WebMsg) => void,
): void {
  const activeErrors =
    model.outcome.type === "invalid" ? model.outcome.errors : []

  syncTextInput(shell, {
    id: "input-mandatory",
    value: model.form.mandatory,
    invalid: activeErrors.some(affectsMandatory),
  })

  syncTextInput(shell, {
    id: "input-other-letters",
    value: model.form.otherLetters,
    invalid: activeErrors.some(affectsOtherLetters),
  })

  syncTextInput(shell, {
    id: "input-size",
    value: model.form.size,
    invalid: activeErrors.some(affectsSize),
  })

  const repeatsInput = shell.querySelector<HTMLInputElement>("#toggle-repeats")
  if (repeatsInput !== null) {
    repeatsInput.checked = model.form.repeats
  }

  const submitBtn = shell.querySelector<HTMLButtonElement>("#btn-solve")
  if (submitBtn !== null) {
    updateSubmitButton(submitBtn, model.dictionary.type === "loading")
  }

  const prev = renderedResultsState.get(shell)
  const resultsChanged =
    prev === undefined ||
    prev.dictionary !== model.dictionary ||
    prev.outcome !== model.outcome

  if (!resultsChanged) {
    return
  }

  const resultsPane = shell.querySelector<HTMLElement>(".pane-results")
  if (resultsPane !== null) {
    resultsPane.replaceChildren(renderResults(model, dispatch))
  }

  renderedResultsState.set(shell, {
    dictionary: model.dictionary,
    outcome: model.outcome,
  })

  const announcer = shell.querySelector<HTMLElement>(`#${STATUS_ANNOUNCER_ID}`)
  if (announcer !== null) {
    announcer.textContent = formatStatusAnnouncement(model)
  }

  if (model.outcome.type === "invalid" && resultsPane !== null) {
    const summary = resultsPane.querySelector<HTMLElement>(
      `#${VALIDATION_SUMMARY_ID}`,
    )
    if (summary !== null) {
      summary.focus()
    }
  }
}
