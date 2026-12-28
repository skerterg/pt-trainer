import { AccountPanel } from '../components/AccountPanel'
import type { Account } from '../lib/useAccount'
import type { Settings as SettingsValues } from '../types'

const DAILY_OPTIONS = [5, 10, 20, 30]

interface Props {
  settings: SettingsValues
  account: Account
  onChange(settings: SettingsValues): void
}

export function Settings({ settings, account, onChange }: Props) {
  return (
    <main className="screen">
      <h1 className="screen-title">Settings</h1>
      <fieldset className="choice">
        <legend>New sentences per day</legend>
        <div className="choice-options">
          {DAILY_OPTIONS.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="dailyNew"
                checked={settings.dailyNew === value}
                onChange={() => onChange({ ...settings, dailyNew: value })}
              />
              <span>{value}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="switch">
        <span>
          Check my speech with the microphone
          <small>Needs internet. Works in Chrome, not in Brave.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.speechCheck}
          onChange={(event) => onChange({ ...settings, speechCheck: event.target.checked })}
        />
      </label>
      <p className="muted">
        The next block of 10 opens once you have recalled every sentence in the current one. You can always learn
        more after your daily sentences.
      </p>
      <AccountPanel account={account} />
      {account.state.status !== 'signedIn' && (
        <p className="muted">
          Without an account, your progress is stored only in this browser. Clearing this site’s data deletes it.
        </p>
      )}
    </main>
  )
}
