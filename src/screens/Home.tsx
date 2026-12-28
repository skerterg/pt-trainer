import type { TodayPlan } from '../lib/session'

interface Props {
  plan: TodayPlan
  block: number | null
  learnedAnything: boolean
  /** New sentences available beyond today's limit. */
  moreCount: number
  onStart(): void
  onMore(): void
}

export function Home({ plan, block, learnedAnything, moreCount, onStart, onMore }: Props) {
  const recalls = plan.reviews.length + plan.unchecked.length
  const hasWork = recalls + plan.fresh.length > 0

  return (
    <main className="screen home">
      <div>
        <p className="eyebrow">European Portuguese</p>
        <h1 className="screen-title">{hasWork ? (learnedAnything ? 'Today' : 'Your first sentences') : 'All done for today'}</h1>
      </div>
      {hasWork ? (
        <>
          <dl className="today">
            <div>
              <dt>To review</dt>
              <dd>{recalls}</dd>
            </div>
            <div>
              <dt>New{plan.fresh.length > 0 && block !== null ? `, block ${block}` : ''}</dt>
              <dd>{plan.fresh.length}</dd>
            </div>
          </dl>
          <button type="button" className="button is-primary is-large" onClick={onStart}>
            Start
          </button>
        </>
      ) : (
        <>
          <p className="muted">
            {block === null
              ? 'You have learned every sentence. Reviews will keep coming back when they are due.'
              : 'Come back tomorrow, or keep going now.'}
          </p>
          {moreCount > 0 && (
            <button type="button" className="button is-primary is-large" onClick={onMore}>
              Learn {moreCount} more
            </button>
          )}
        </>
      )}
    </main>
  )
}
