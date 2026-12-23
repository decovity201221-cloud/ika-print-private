import React, { useState, useEffect, useRef } from 'react';

interface FlexibleNumberInputProps {
  value: number | undefined | null;
  onValueChange: (val: number) => void;
  /** Optional raw string callback if parent also wants empty string tracking */
  onEmptyChange?: () => void;
  /** Value committed on blur if the field is left completely empty */
  fallbackOnBlur?: number;
  /** Allow decimal numbers (supports both '.' and Indonesian ',' separator) */
  allowDecimal?: boolean;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  className?: string;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** If true, clears to empty string instead of showing "0" when value is 0 and unfocused */
  blankWhenZero?: boolean;
}

/**
 * Normalizes a free-form typed numeric string:
 * - Converts Indonesian comma decimal separator ',' to '.'
 * - Strips invalid characters
 * - Allows empty string "", trailing dot "1.", or partial decimal "0."
 */
function sanitizeNumericDraft(raw: string, allowDecimal: boolean): string {
  if (!raw) return '';
  if (!allowDecimal) {
    return raw.replace(/[^\d]/g, '');
  }
  // Normalize comma to dot
  let cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  // Keep only the first decimal point
  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    cleaned =
      cleaned.slice(0, firstDot + 1) +
      cleaned.slice(firstDot + 1).replace(/\./g, '');
  }
  return cleaned;
}

function formatNumberToDraft(
  value: number | undefined | null,
  blankWhenZero: boolean
): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '';
  if (blankWhenZero && value === 0) return '';
  return String(value);
}

/**
 * Flexible numeric input that lets users freely delete all digits (empty field),
 * type decimals with '.' or ',', paste numbers cleanly, and nudge with Arrow keys —
 * never snapping back to "0" or "1" mid-typing.
 */
export const FlexibleNumberInput: React.FC<FlexibleNumberInputProps> = ({
  value,
  onValueChange,
  onEmptyChange,
  fallbackOnBlur,
  allowDecimal = false,
  min,
  max,
  step = 1,
  placeholder,
  className = '',
  title,
  ariaLabel,
  disabled = false,
  blankWhenZero = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() =>
    formatNumberToDraft(value, blankWhenZero)
  );
  const lastEmittedRef = useRef<number | null>(
    value === undefined || value === null ? null : value
  );

  // Sync external programmatic updates (e.g. preset buttons like 100cm/150cm/200cm or catalog tier updates)
  useEffect(() => {
    const incoming =
      value === undefined || value === null || Number.isNaN(value) ? null : value;
    if (!isFocused) {
      setDraft(formatNumberToDraft(value, blankWhenZero));
      lastEmittedRef.current = incoming;
    } else if (incoming !== null && incoming !== lastEmittedRef.current) {
      // Only override draft while focused if the change clearly came from outside (not our own onChange)
      setDraft(formatNumberToDraft(value, blankWhenZero));
      lastEmittedRef.current = incoming;
    }
  }, [value, isFocused, blankWhenZero]);

  const clamp = (n: number): number => {
    let result = n;
    if (min !== undefined && result < min) result = min;
    if (max !== undefined && result > max) result = max;
    return result;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const sanitized = sanitizeNumericDraft(raw, allowDecimal);
    setDraft(sanitized);

    if (sanitized === '' || sanitized === '.') {
      if (onEmptyChange) {
        lastEmittedRef.current = null;
        onEmptyChange();
      } else {
        // Live subtotal reacts as 0 while field is empty, without snapping draft text back to "0"!
        lastEmittedRef.current = 0;
        onValueChange(0);
      }
      return;
    }

    const parsed = allowDecimal
      ? parseFloat(sanitized)
      : parseInt(sanitized, 10);

    if (!Number.isNaN(parsed)) {
      const safe = max !== undefined && parsed > max ? max : parsed;
      lastEmittedRef.current = safe;
      if (safe !== parsed) {
        setDraft(String(safe));
      }
      onValueChange(safe);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    // Do not force-clear; let user edit or easily delete/replace
    if (e.target.value === '0' && blankWhenZero) {
      setDraft('');
    }
  };

  const handleBlur = () => {
    setIsFocused(false);

    if (draft === '' || draft === '.') {
      if (fallbackOnBlur !== undefined) {
        const clampedFallback = clamp(fallbackOnBlur);
        lastEmittedRef.current = clampedFallback;
        onValueChange(clampedFallback);
        setDraft(formatNumberToDraft(clampedFallback, blankWhenZero));
      } else {
        setDraft('');
      }
      return;
    }

    const parsed = allowDecimal ? parseFloat(draft) : parseInt(draft, 10);
    if (Number.isNaN(parsed)) {
      if (fallbackOnBlur !== undefined) {
        const clampedFallback = clamp(fallbackOnBlur);
        lastEmittedRef.current = clampedFallback;
        onValueChange(clampedFallback);
        setDraft(formatNumberToDraft(clampedFallback, blankWhenZero));
      } else {
        setDraft('');
      }
      return;
    }

    const finalVal = clamp(parsed);
    lastEmittedRef.current = finalVal;
    onValueChange(finalVal);
    setDraft(formatNumberToDraft(finalVal, blankWhenZero));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const base =
        draft === '' || draft === '.'
          ? 0
          : (allowDecimal ? parseFloat(draft) : parseInt(draft, 10)) || 0;
      const delta = e.key === 'ArrowUp' ? step : -step;
      const rawNext = base + delta;
      const rounded = allowDecimal
        ? Math.round(rawNext * 1000) / 1000
        : Math.round(rawNext);
      const next = clamp(rounded);
      lastEmittedRef.current = next;
      setDraft(String(next));
      onValueChange(next);
    }
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className={className}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      autoComplete="off"
      spellCheck={false}
    />
  );
};
