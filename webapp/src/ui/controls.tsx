import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, useId } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

/** main: the one thing to do here. hot: scanning only. quiet, text: the rest. */
export function Button({
  look = 'quiet',
  wide = false,
  busy = false,
  className = '',
  disabled = false,
  ...rest
}: ButtonProps & { look?: 'main' | 'hot' | 'quiet' | 'text'; wide?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      className={`btn ${look} ${wide ? 'wide' : ''} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    />
  )
}

/** A button that is only an icon always needs a label. */
export function IconButton({ label, box = false, className = '', ...rest }: ButtonProps & { label: string; box?: boolean }) {
  return <button type="button" className={`icon-btn ${box ? 'box' : ''} ${className}`} aria-label={label} title={label} {...rest} />
}

interface FieldProps {
  label: string
  /** Shown under the field until there is an error. */
  note?: ReactNode
  error?: string | null | undefined
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string
  onChange: (value: string) => void
  unit?: string
}

export function TextField({ label, note, error, unit, onChange, ...rest }: FieldProps & InputProps) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className={`field-box ${error ? 'bad' : ''}`}>
        <input
          id={id}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error || note ? `${id}-note` : undefined}
          onChange={(event) => onChange(event.target.value)}
          {...rest}
        />
        {unit && <span className="field-unit">{unit}</span>}
      </div>
      <FieldNote id={`${id}-note`} note={note} error={error} />
    </div>
  )
}

/** Text as typed; read it with parseDecimal, which takes a comma or a point. */
export const NumberField = (props: FieldProps & InputProps & { whole?: boolean }) => {
  const { whole = false, ...rest } = props
  return <TextField inputMode={whole ? 'numeric' : 'decimal'} enterKeyHint="done" onFocus={(event) => event.target.select()} {...rest} />
}

const FieldNote = ({ id, note, error }: { id: string; note: ReactNode; error: string | null | undefined }) =>
  error ? (
    <p id={id} className="field-error" role="alert">
      {error}
    </p>
  ) : note ? (
    <p id={id} className="field-note">
      {note}
    </p>
  ) : null

export interface Option<Value> {
  value: Value
  label: string
  disabled?: boolean
}

/** For more options than fit side by side; the phone shows its own list. */
export function SelectField<Value extends string | number>({
  label,
  note,
  error,
  value,
  options,
  onChange,
}: FieldProps & { value: Value; options: readonly Option<Value>[]; onChange: (value: Value) => void }) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="field-box">
        <select id={id} value={String(value)} onChange={(event) => onChange(options[event.target.selectedIndex]!.value)}>
          {options.map((option) => (
            <option key={option.value} value={String(option.value)} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="field-unit" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M4 8l8 8 8-8" />
          </svg>
        </span>
      </div>
      <FieldNote id={`${id}-note`} note={note} error={error} />
    </div>
  )
}

/** Two to five options side by side. The label is read out, or shown above. */
export function Choice<Value extends string | number>({
  label,
  showLabel = false,
  value,
  options,
  onChange,
}: {
  label: string
  showLabel?: boolean
  value: Value
  options: readonly Option<Value>[]
  onChange: (value: Value) => void
}) {
  const name = useId()
  return (
    <div className="field" role="radiogroup" aria-label={label}>
      {showLabel && (
        <span className="field-label" aria-hidden="true">
          {label}
        </span>
      )}
      <div className="choice">
        {options.map((option) => (
          <label key={option.value}>
            <input
              className="sr"
              type="radio"
              name={name}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  )
}

export function Switch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="switch">
      {label}
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

export function Note({ children, bad = false, action }: { children: ReactNode; bad?: boolean; action?: ReactNode }) {
  return (
    <div className={`note ${bad ? 'bad' : ''}`} role={bad ? 'alert' : undefined}>
      <p>{children}</p>
      {action}
    </div>
  )
}

export const Loading = ({ label }: { label: string }) => (
  <div className="loading" role="status" aria-label={label}>
    <i />
  </div>
)
