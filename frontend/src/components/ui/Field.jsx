import { forwardRef, useId } from 'react';
import clsx from 'clsx';

function Wrap({ id, label, error, hint, required, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label">
          {label}{required && <span className="text-bad" aria-hidden> *</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-bad">{error}</p>}
    </div>
  );
}

const aria = (id, error) => ({ 'aria-invalid': !!error || undefined, 'aria-describedby': error ? `${id}-err` : undefined });

export const Input = forwardRef(function Input({ label, error, hint, required, className, id, ...rest }, ref) {
  const gen = useId();
  const fid = id || gen;
  return (
    <Wrap id={fid} label={label} error={error} hint={hint} required={required}>
      <input ref={ref} id={fid} required={required && undefined} className={clsx('field', error && 'field-error', className)} {...aria(fid, error)} {...rest} />
    </Wrap>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, required, className, id, children, ...rest }, ref) {
  const gen = useId();
  const fid = id || gen;
  return (
    <Wrap id={fid} label={label} error={error} hint={hint} required={required}>
      <select ref={ref} id={fid} className={clsx('field', error && 'field-error', className)} {...aria(fid, error)} {...rest}>{children}</select>
    </Wrap>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, required, className, id, rows = 4, ...rest }, ref) {
  const gen = useId();
  const fid = id || gen;
  return (
    <Wrap id={fid} label={label} error={error} hint={hint} required={required}>
      <textarea ref={ref} id={fid} rows={rows} className={clsx('field resize-y', error && 'field-error', className)} {...aria(fid, error)} {...rest} />
    </Wrap>
  );
});
