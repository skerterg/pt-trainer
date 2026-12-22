interface Props {
  learned: number
  total: number
  due: number
  streak: number
}

export function Stats({ learned, total, due, streak }: Props) {
  return (
    <main className="screen">
      <h1 className="screen-title">Stats</h1>
      <dl className="stats">
        <div>
          <dt>Sentences learned</dt>
          <dd>
            {learned} <small>of {total}</small>
          </dd>
        </div>
        <div>
          <dt>Reviews due today</dt>
          <dd>{due}</dd>
        </div>
        <div>
          <dt>Current streak</dt>
          <dd>
            {streak} <small>{streak === 1 ? 'day' : 'days'}</small>
          </dd>
        </div>
      </dl>
    </main>
  )
}
