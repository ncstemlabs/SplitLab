import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  Minus,
  Plus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { describeTimeError, formatSecondsValue, formatSmart, formatTimeCs, MAX_TIME_CS, parseSecondsToCs, parseTimeCs } from '../lib/time';

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`.trim()}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <Loader2 size={16} className="spin" aria-hidden="true" />
      ) : Icon ? (
        <Icon size={size === 'sm' ? 15 : 16} strokeWidth={2} aria-hidden="true" />
      ) : null}
      {children ? <span className="btn-label">{children}</span> : null}
      {IconRight ? <IconRight size={15} strokeWidth={2} aria-hidden="true" /> : null}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'outline' | 'soft' | 'danger';
  size?: 'sm' | 'md';
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`icon-btn icon-btn--${variant} icon-btn--${size} ${className}`.trim()}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control                                                   */
/* ------------------------------------------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
  title?: string;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  className = '',
}: SegmentedProps<T>) {
  return (
    <div
      className={`segmented segmented--${size} ${fullWidth ? 'segmented--full' : ''} ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`segmented__item ${value === option.value ? 'is-active' : ''}`}
          aria-pressed={value === option.value}
          aria-label={option.ariaLabel}
          title={option.title}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Select                                                              */
/* ------------------------------------------------------------------ */

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectFieldProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  ariaLabel: string;
  id?: string;
  className?: string;
  disabled?: boolean;
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  id,
  className = '',
  disabled = false,
}: SelectFieldProps<T>) {
  return (
    <span className={`select-wrap ${className}`.trim()}>
      <select
        id={id}
        className="select"
        value={value}
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={15} strokeWidth={2.2} aria-hidden="true" className="select-chevron" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Number input                                                        */
/* ------------------------------------------------------------------ */

interface NumberInputProps {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  multipleOfStep?: boolean;
  multipleError?: string;
  ariaLabel: string;
  suffix?: string;
  className?: string;
  id?: string;
}

export function NumberInput({
  value,
  onCommit,
  min,
  max,
  step = 1,
  integer = true,
  multipleOfStep = false,
  multipleError,
  ariaLabel,
  suffix,
  className = '',
  id,
}: NumberInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
      setError('');
    }
  }, [value, focused]);

  const validate = (raw: string): { number: number | null; message: string } => {
    const text = raw.trim();
    if (!text) return { number: null, message: '' };
    if (!/^\d+(\.\d+)?$/.test(text)) return { number: null, message: 'Enter a number.' };
    const number = Number(text);
    if (!Number.isFinite(number)) return { number: null, message: 'Enter a number.' };
    if (integer && !Number.isInteger(number)) return { number: null, message: 'Use a whole number.' };
    if (number < min || number > max) {
      return {
        number: null,
        message: `Enter ${min.toLocaleString('en-US')}–${max.toLocaleString('en-US')}.`,
      };
    }
    if (multipleOfStep) {
      const ratio = number / step;
      if (Math.abs(ratio - Math.round(ratio)) > 1e-9) {
        return { number: null, message: multipleError ?? `Use a multiple of ${step}.` };
      }
    }
    return { number, message: '' };
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    const result = validate(raw);
    if (result.number !== null) {
      setError('');
      onCommit(result.number);
    } else {
      setError(result.message);
    }
  };

  const commitOnBlur = () => {
    setFocused(false);
    const result = validate(draft);
    if (result.number !== null) {
      onCommit(result.number);
      setDraft(String(result.number));
      setError('');
    } else {
      setDraft(String(value));
      setError('');
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      setDraft(String(value));
      setError('');
      event.currentTarget.blur();
    }
  };

  return (
    <span className={`input-shell number-input ${error ? 'has-error' : ''} ${className}`.trim()}>
      <input
        id={id}
        className="input-control"
        type="text"
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        spellCheck={false}
        value={draft}
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        title={error || undefined}
        onFocus={(event) => {
          setFocused(true);
          event.currentTarget.select();
        }}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={commitOnBlur}
        onKeyDown={handleKeyDown}
      />
      {suffix ? <span className="input-suffix">{suffix}</span> : null}
      {error ? <span className="input-error-pop">{error}</span> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Stepper input (reps)                                                */
/* ------------------------------------------------------------------ */

interface StepperInputProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  ariaLabel: string;
  decreaseLabel: string;
  increaseLabel: string;
  className?: string;
}

export function StepperInput({
  value,
  onChange,
  min,
  max,
  ariaLabel,
  decreaseLabel,
  increaseLabel,
  className = '',
}: StepperInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const commit = (next: number) => {
    onChange(Math.min(max, Math.max(min, Math.round(next))));
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    if (/^\d+$/.test(raw)) {
      const number = Number(raw);
      if (number >= min && number <= max) onChange(number);
    }
  };

  const finish = () => {
    setFocused(false);
    setDraft(String(value));
  };

  return (
    <span className={`stepper ${className}`.trim()}>
      <button
        type="button"
        className="stepper__btn"
        aria-label={decreaseLabel}
        disabled={value <= min}
        onClick={() => commit(value - 1)}
      >
        <Minus size={13} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <input
        className="stepper__input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        aria-label={ariaLabel}
        onFocus={(event) => {
          setFocused(true);
          event.currentTarget.select();
        }}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(String(value));
            event.currentTarget.blur();
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            commit(value + 1);
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            commit(value - 1);
          }
        }}
      />
      <button
        type="button"
        className="stepper__btn"
        aria-label={increaseLabel}
        disabled={value >= max}
        onClick={() => commit(value + 1)}
      >
        <Plus size={13} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Time field                                                          */
/* ------------------------------------------------------------------ */

interface TimeFieldProps {
  valueCs: number;
  onCommit: (cs: number) => void;
  minCs?: number;
  maxCs?: number;
  ariaLabel: string;
  className?: string;
  compact?: boolean;
  id?: string;
}

/** Local draft lets swimmers type freely; only valid values reach application state. */
export function TimeField({
  valueCs,
  onCommit,
  minCs = 1,
  maxCs = MAX_TIME_CS,
  ariaLabel,
  className = '',
  compact = false,
  id,
}: TimeFieldProps) {
  const format = (cs: number) => formatSmart(cs);
  const [draft, setDraft] = useState(format(valueCs));
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(format(valueCs));
      setError('');
    }
  }, [valueCs, focused]);

  const validate = (raw: string): { cs: number | null; message: string } => {
    const text = raw.trim();
    if (!text) return { cs: null, message: '' };
    const parsed = parseTimeCs(text);
    if (parsed === null) {
      const message = describeTimeError(text, 0);
      return { cs: null, message: message === 'Use at least 0:00.' ? 'Enter a valid time.' : message };
    }
    if (parsed < minCs) {
      return { cs: null, message: `Minimum ${formatTimeCs(minCs, { precision: 'auto', minutes: 'trim' })}` };
    }
    if (parsed > maxCs) {
      return { cs: null, message: `Maximum ${formatTimeCs(maxCs, { precision: 'auto', minutes: 'trim' })}` };
    }
    return { cs: parsed, message: '' };
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    const result = validate(raw);
    if (result.cs !== null) {
      setError('');
      onCommit(result.cs);
    } else {
      setError(result.message);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const result = validate(draft);
    if (result.cs !== null) {
      onCommit(result.cs);
      setDraft(format(result.cs));
      setError('');
    } else {
      setDraft(format(valueCs));
      setError('');
    }
  };

  return (
    <span
      className={`input-shell time-input ${compact ? 'time-input--compact' : ''} ${error ? 'has-error' : ''} ${className}`.trim()}
    >
      <input
        id={id}
        className="input-control time-control"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={draft}
        placeholder="0:00"
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        title={error || undefined}
        onFocus={(event) => {
          setFocused(true);
          event.currentTarget.select();
        }}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(format(valueCs));
            setError('');
            event.currentTarget.blur();
          }
        }}
      />
      {error ? (
        <span className="input-error-pop" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Seconds field (step sizes)                                          */
/* ------------------------------------------------------------------ */

interface SecondsFieldProps {
  valueCs: number;
  onCommit: (cs: number) => void;
  minCs: number;
  maxCs: number;
  ariaLabel: string;
  suffix?: string;
  className?: string;
  id?: string;
}

export function SecondsField({
  valueCs,
  onCommit,
  minCs,
  maxCs,
  ariaLabel,
  suffix = 's',
  className = '',
  id,
}: SecondsFieldProps) {
  const [draft, setDraft] = useState(formatSecondsValue(valueCs));
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatSecondsValue(valueCs));
      setError('');
    }
  }, [valueCs, focused]);

  const validate = (raw: string): { cs: number | null; message: string } => {
    const text = raw.trim();
    if (!text) return { cs: null, message: '' };
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return { cs: null, message: 'Enter a number of seconds.' };
    const parsed = parseSecondsToCs(text);
    if (parsed === null) return { cs: null, message: 'Enter a number of seconds.' };
    if (parsed < minCs || parsed > maxCs) {
      return {
        cs: null,
        message: `Enter ${formatSecondsValue(minCs)}–${formatSecondsValue(maxCs)} s.`,
      };
    }
    return { cs: parsed, message: '' };
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    const result = validate(raw);
    if (result.cs !== null) {
      setError('');
      onCommit(result.cs);
    } else {
      setError(result.message);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const result = validate(draft);
    if (result.cs !== null) {
      onCommit(result.cs);
      setDraft(formatSecondsValue(result.cs));
      setError('');
    } else {
      setDraft(formatSecondsValue(valueCs));
      setError('');
    }
  };

  return (
    <span className={`input-shell seconds-input ${error ? 'has-error' : ''} ${className}`.trim()}>
      <input
        id={id}
        className="input-control"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        title={error || undefined}
        onFocus={(event) => {
          setFocused(true);
          event.currentTarget.select();
        }}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setDraft(formatSecondsValue(valueCs));
            setError('');
            event.currentTarget.blur();
          }
        }}
      />
      {suffix ? <span className="input-suffix">{suffix}</span> : null}
      {error ? (
        <span className="input-error-pop" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hideClose?: boolean;
  className?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  eyebrow,
  description,
  children,
  footer,
  size = 'md',
  hideClose = false,
  className = '',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.body.classList.add('has-modal');
    } else if (!open && dialog.open) {
      dialog.close();
      document.body.classList.remove('has-modal');
    }
    return () => {
      if (dialog.open) {
        dialog.close();
        document.body.classList.remove('has-modal');
      }
    };
  }, [open]);

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`.trim()}
      aria-labelledby={title ? titleId : undefined}
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
    >
      {open ? (
        <div className={`dialog-panel dialog-panel--${size}`}>
          {title || eyebrow ? (
            <header className="dialog-head">
              <div className="dialog-head-text">
                {eyebrow ? <div className="dialog-eyebrow">{eyebrow}</div> : null}
                {title ? (
                  <h2 id={titleId} className="dialog-title">
                    {title}
                  </h2>
                ) : null}
                {description ? <div className="dialog-desc">{description}</div> : null}
              </div>
              {!hideClose ? (
                <IconButton label="Close dialog" onClick={onClose}>
                  <X size={18} />
                </IconButton>
              ) : null}
            </header>
          ) : null}
          {children !== null && children !== undefined ? (
            <div className="dialog-body">{children}</div>
          ) : null}
          {footer ? <footer className="dialog-foot">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={message}
      size="sm"
      hideClose
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

interface PromptDialogProps {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  initialValue: string;
  submitLabel: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export function PromptDialog({
  open,
  title,
  description,
  label,
  initialValue,
  submitLabel,
  onSubmit,
  onCancel,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const inputId = useId();
  const errorId = useId();
  const formId = useId();

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setError('');
    }
  }, [open, initialValue]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setError('Enter a workout name.');
      return;
    }
    onSubmit(trimmed.slice(0, 60));
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      size="sm"
      hideClose
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} className="prompt-form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor={inputId}>
          {label}
        </label>
        <input
          id={inputId}
          className={`text-input ${error ? 'is-invalid' : ''}`.trim()}
          type="text"
          value={value}
          maxLength={60}
          autoComplete="off"
          autoFocus
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError('');
          }}
        />
        {error ? (
          <p id={errorId} className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

export type ToastTone = 'success' | 'info' | 'error' | 'warning';

export interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  const icons: Record<ToastTone, LucideIcon> = {
    success: CheckCircle2,
    info: Info,
    warning: AlertCircle,
    error: AlertCircle,
  };
  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = icons[toast.tone];
        return (
          <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
            <Icon size={17} strokeWidth={2.2} aria-hidden="true" className="toast-icon" />
            <span className="toast-message">{toast.message}</span>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss(toast.id);
                }}
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              className="toast-close"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
