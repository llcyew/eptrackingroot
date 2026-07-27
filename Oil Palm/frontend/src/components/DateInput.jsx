import React, { useMemo, useRef } from 'react';
import { toApiDate, toDisplayDate } from '../utils/dateFormat';

const DateInput = ({
  value,
  onChange,
  required = false,
  disabled = false,
  className = 'input-premium',
  id,
  name
}) => {
  const pickerRef = useRef(null);

  const pickerValue = useMemo(() => {
    if (!value) return '';
    return toApiDate(value) || '';
  }, [value]);

  const displayValue = useMemo(() => {
    if (!value) return '';
    const display = toDisplayDate(value);
    return display === '-' ? '' : display;
  }, [value]);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        className={className}
        value={displayValue}
        placeholder="dd/mm/yyyy"
        readOnly
        disabled={disabled}
      />
      <input
        id={id ? `${id}__picker` : undefined}
        name={name}
        required={required}
        disabled={disabled}
        ref={pickerRef}
        type="date"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        value={pickerValue}
        onChange={(event) => {
          onChange(toDisplayDate(event.target.value));
          requestAnimationFrame(() => pickerRef.current?.blur());
        }}
        aria-label="Select date"
      />
    </div>
  );
};

export default DateInput;
