import type { LearnedBlock } from '../lib/session'

interface Props {
  blocks: LearnedBlock[]
  onPractise(block: number): void
}

export function Blocks({ blocks, onPractise }: Props) {
  return (
    <main className="screen">
      <h1 className="screen-title">Blocks</h1>
      {blocks.length === 0 ? (
        <p className="muted">Blocks you have learned appear here, so you can practise them again at any time.</p>
      ) : (
        <>
          <p className="muted">
            Practise any block again. Sentences you know keep their review dates. The ones you miss come back tomorrow.
          </p>
          <ul className="blocks">
            {blocks.map(({ block, example, learned, total }) => (
              <li key={block}>
                <button type="button" onClick={() => onPractise(block)}>
                  <span className="block-name">Block {block}</span>
                  <span className="block-count">{learned === total ? total : `${learned} of ${total}`}</span>
                  <span className="block-example" lang="pt-PT">
                    {example}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
