import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { GameStatus } from '../types/game'
import './GameInstructions.css'

const InstructionsContext = createContext<{ open(): void; button: RefObject<HTMLButtonElement | null> } | null>(null)
const preferenceKey = 'wreckage-instructions-hidden'
let sessionPreference = false
let preferenceWriteFailed = false

function loadPreference() {
  if (preferenceWriteFailed) return sessionPreference
  try {
    sessionPreference = localStorage.getItem(preferenceKey) === 'true'
  } catch { /* Keep the preference for this page session when storage is blocked. */ }
  return sessionPreference
}

export function GameInstructionsButton() {
  const instructions = useContext(InstructionsContext)
  if (!instructions) return null
  return <button className="game-help-button secondary" ref={instructions.button} aria-label="Visa spelinstruktioner"
    onClick={instructions.open}>?</button>
}

/** One instance per joined game visit, retained when the lobby becomes the board. */
export function GameInstructions({ status, children }: { status: GameStatus | null; children: ReactNode }) {
  const [hideAutomatic, setHideAutomatic] = useState(loadPreference)
  const [open, setOpen] = useState(status !== null && status !== 'FINISHED' && !hideAutomatic)
  const dialog = useRef<HTMLDialogElement>(null)
  const helpButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const preferenceCheckbox = useRef<HTMLInputElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      closeButton.current?.focus()
    } else if (!open && element.open) {
      element.close()
      helpButton.current?.focus()
    }
  }, [open])

  function changePreference(hidden: boolean) {
    sessionPreference = hidden
    setHideAutomatic(hidden)
    try {
      localStorage.setItem(preferenceKey, String(hidden))
      preferenceWriteFailed = false
    } catch { preferenceWriteFailed = true }
  }

  return <InstructionsContext value={status === null ? null : {
    open: () => { setHideAutomatic(loadPreference()); setOpen(true) }, button: helpButton,
  }}>
    {children}
    {status !== null && <dialog className="instructions-dialog" ref={dialog} aria-labelledby={titleId}
      onKeyDown={event => {
        if (event.key !== 'Tab') return
        if (event.shiftKey && document.activeElement === closeButton.current) {
          event.preventDefault(); preferenceCheckbox.current?.focus()
        } else if (!event.shiftKey && document.activeElement === preferenceCheckbox.current) {
          event.preventDefault(); closeButton.current?.focus()
        }
      }}
      onCancel={event => { event.preventDefault(); setOpen(false) }} onClose={() => setOpen(false)}>
      <header className="instructions-heading">
        <h2 id={titleId}>Så spelar du</h2>
        <button ref={closeButton} className="instructions-close" aria-label="Stäng" onClick={() => setOpen(false)}>Stäng <span aria-hidden="true">×</span></button>
      </header>
      <div className="instructions-scroll">
        <InstructionsText />
        <p className="instructions-notice">Pågående spel fortsätter medan hjälpen är öppen.</p>
      </div>
      <footer className="instructions-footer">
        <label><input ref={preferenceCheckbox} type="checkbox" checked={hideAutomatic} onChange={event => changePreference(event.target.checked)} />Visa aldrig igen</label>
      </footer>
    </dialog>}
  </InstructionsContext>
}

function InstructionsText() {
  return <ul className="instructions-text">
    <li><strong>Samla flaggor:</strong> Flest flaggor vinner. De låses upp i ordning 1–4; kör in på den markerade flaggan för att ta den.</li>
    <li><strong>Styr roboten:</strong> Framåt och Backa flyttar roboten. Vänster, Höger och Vänd vrider den.</li>
    <li><strong>Fyll kön:</strong> Nya kommandon hamnar på första lediga platsen 3–5. Platserna 1–2 är låsta. Inlagda kommandon kan inte ändras.</li>
    <li><strong>Tänk framåt:</strong> Roboten utför ett kommando per tick, automatiskt. Tomma köplatser innebär att den väntar.</li>
    <li><strong>Använd laser:</strong> Skjut rakt fram för att knuffa robotar och försöka stjäla nyligen tagna flaggor.</li>
    <li><strong>Skydda dig:</strong> Skölden kan användas en gång per match. Den startar nästa tick och skyddar i fem tick.</li>
  </ul>
}

export function QuickStartGuide() {
  const titleId = useId()
  return <section className="panel quick-start" aria-labelledby={titleId}>
    <h2 id={titleId}>Så spelar du</h2>
    <InstructionsText />
  </section>
}
