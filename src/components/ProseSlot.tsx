import { FileEdit } from 'lucide-react'
import { countWords } from '../content/prose'
import type { ProseSlotData } from '../types/project'

interface ProseSlotProps {
  slot: ProseSlotData
  showGuides: boolean
  simple?: boolean
}

export function ProseSlot({ slot, showGuides, simple = false }: ProseSlotProps) {
  const words = countWords(slot.draftText)
  const hasDraft = words > 0

  if (simple && !hasDraft) {
    return (
      <section className="prose-column prose-slot" id={slot.id}>
        <div className="prose-placeholder prose-placeholder-simple">
          <p>{slot.simplePlaceholder ?? slot.purposeNote}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="prose-column prose-slot" id={slot.id}>
      {slot.heading && <h2 className="section-heading">{slot.heading}</h2>}

      {hasDraft ? (
        <div className="prose-body">
          {showGuides && (
            <div className="prose-meta-strip">
              <span className="mono-tag">{slot.sectionLabel}</span>
              <span className="mono-tag">
                {words} / ~{slot.targetWords} words
              </span>
            </div>
          )}
          {slot.draftText
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((para, i) => (
              <p key={i}>{para.trim()}</p>
            ))}
        </div>
      ) : (
        <div className="prose-placeholder">
          <div className="prose-placeholder-head">
            <span className="prose-placeholder-label">
              <FileEdit size={14} aria-hidden="true" />
              {slot.sectionLabel}
            </span>
            <span className="mono-tag">
              0 / ~{slot.targetWords} words
            </span>
          </div>
          <p className="prose-placeholder-purpose">{slot.purposeNote}</p>
          <ul className="prose-placeholder-bullets">
            {slot.promptBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <p className="prose-placeholder-hint">
            Write this section in <code>src/content/prose.ts</code> {'\u2192'}{' '}
            <code>PROSE_SLOTS.{slot.id}.draftText</code>
          </p>
        </div>
      )}
    </section>
  )
}