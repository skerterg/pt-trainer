import type { MatchResult } from '../lib/matching'

export function DiffView({ result, passed }: { result: MatchResult; passed: boolean }) {
  const hasMissing = result.words.some((word) => word.kind === 'missing')
  const hasExtra = result.words.some((word) => word.kind === 'extra')
  return (
    <div className={passed ? 'verdict is-pass' : 'verdict is-fail'}>
      <p className="verdict-title" role="status">
        {passed ? 'Understood' : 'Not quite'}
      </p>
      <p className="diff" lang="pt-PT">
        {result.words.map((word, index) => (
          <span key={index}>
            <span className={`word-${word.kind}`}>{word.text}</span>{' '}
          </span>
        ))}
      </p>
      {(hasMissing || hasExtra) && (
        <p className="legend">
          {hasMissing && <span className="word-missing">not heard</span>}
          {hasExtra && <span className="word-extra">heard instead or extra</span>}
        </p>
      )}
    </div>
  )
}
