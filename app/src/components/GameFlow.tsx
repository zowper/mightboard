import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Hand,
  Info,
  Maximize2,
  RefreshCw,
  RotateCw,
  SlidersHorizontal,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import type { MarkerColorId } from '../types/game';
import type { LeaderboardPlayerScore } from '../types/leaderboard';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useParty } from '../context/PartyContext';
import { useRoom } from '../context/RoomContext';
import { GAME_CATALOG } from '../games/catalog';
import { getAccessibleBadgeBg, getMarkerColor } from '../utils/colors';
import { getLeaderboardConfig } from '../utils/leaderboardConfig';

/* -------------------------------------------------------------------------- */
/*  GameStepBar                                                               */
/* -------------------------------------------------------------------------- */

export type StepItem = string | { id?: string; label: string };

export interface GameStepBarProps {
  /** Ordered list of wizard step labels (2–5 short steps recommended) */
  steps: StepItem[];
  /** Zero-based index of the active step */
  currentStep: number;
  /** Optional handler to jump to a step (defaults to completed/previous steps only) */
  onStepClick?: (index: number) => void;
  /** Allow jumping ahead to future steps when onStepClick is provided (default: false) */
  allowFutureJump?: boolean;
  /** Optional back button handler shown on the left when currentStep > 0 or alwaysShowBack is true */
  onBack?: () => void;
  backLabel?: string;
  alwaysShowBack?: boolean;
  /** Optional game accent hex for active progress fill (automatically contrast-safe) */
  accentColor?: string;
  /** Optional compact status/action on the right (e.g. "Round 2") */
  rightSlot?: React.ReactNode;
  className?: string;
}

function getStepLabel(step: StepItem | undefined, index: number): string {
  if (!step) return `Step ${index + 1}`;
  return typeof step === 'string' ? step : step.label;
}

export function GameStepBar({
  steps,
  currentStep,
  onStepClick,
  allowFutureJump = false,
  onBack,
  backLabel = 'Back',
  alwaysShowBack = false,
  accentColor,
  rightSlot,
  className = '',
}: GameStepBarProps) {
  const safeTotal = Math.max(1, steps.length);
  const clampedStep = Math.max(0, Math.min(safeTotal - 1, currentStep));
  const currentLabel = getStepLabel(steps[clampedStep], clampedStep);
  const fillBg = accentColor ? getAccessibleBadgeBg(accentColor) : '#1D4ED8';
  const showBack = Boolean(onBack && (alwaysShowBack || clampedStep > 0));

  return (
    <div
      className={`rounded-xl bg-white/95 border border-[#E5DFD3] px-3 py-1.5 shadow-2xs ${className}`}
      aria-label={`Step ${clampedStep + 1} of ${safeTotal}: ${currentLabel}`}
    >
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {showBack && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
            <span className="font-extrabold text-[#1F2430] tabular-nums shrink-0">
              Step {clampedStep + 1} of {safeTotal}
            </span>
            <span className="text-[#B5A894]" aria-hidden="true">
              ·
            </span>
            <span className="font-bold text-[#525B6E] truncate">{currentLabel}</span>
          </div>
        </div>

        {rightSlot && <div className="shrink-0 flex items-center gap-1.5">{rightSlot}</div>}
      </div>

      {/* Compact segmented progress bar with >=32px accessible touch targets */}
      <div className="mt-1.5 flex items-center gap-1.5" role="list">
        {steps.map((step, idx) => {
          const label = getStepLabel(step, idx);
          const isCurrent = idx === clampedStep;
          const isDone = idx < clampedStep;
          const canClick = Boolean(onStepClick && (isDone || (allowFutureJump && !isCurrent)));

          const barClass = `h-1.5 w-full rounded-full transition-colors ${
            isCurrent || isDone ? '' : 'bg-[#E5DFD3]'
          }`;
          const barStyle = isCurrent
            ? { backgroundColor: fillBg }
            : isDone
              ? { backgroundColor: fillBg, opacity: 0.45 }
              : undefined;

          if (canClick && onStepClick) {
            return (
              <button
                key={typeof step === 'string' ? `${idx}-${step}` : step.id ?? `${idx}-${step.label}`}
                type="button"
                onClick={() => onStepClick(idx)}
                title={`Jump to Step ${idx + 1}: ${label}`}
                aria-label={`Go to Step ${idx + 1}: ${label}`}
                className="flex-1 min-h-[32px] py-2 -my-[11px] flex items-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
              >
                <span className={`block ${barClass} group-hover:opacity-80`} style={barStyle} />
              </button>
            );
          }

          return (
            <div
              key={typeof step === 'string' ? `${idx}-${step}` : step.id ?? `${idx}-${step.label}`}
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
              className="flex-1"
            >
              <span className={`block ${barClass}`} style={barStyle} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  StageCard                                                                 */
/* -------------------------------------------------------------------------- */

export interface StageCardProps {
  /** Concise heading for this single stage */
  title?: React.ReactNode;
  /** Optional 1-line micro-hint (keep short — never a multi-sentence paragraph) */
  hint?: string;
  /** Optional compact eyebrow tag above the title (e.g. "Round 2") */
  eyebrow?: React.ReactNode;
  /** Optional top accent bar hex color */
  accentColor?: string;
  /** Optional compact action aligned to the right of the header */
  headerAction?: React.ReactNode;
  /** Optional footer action area (e.g. primary CTA + secondary action) */
  footer?: React.ReactNode;
  /** Padding density (default: 'normal') */
  padding?: 'compact' | 'normal';
  className?: string;
  children: React.ReactNode;
}

export function StageCard({
  title,
  hint,
  eyebrow,
  accentColor,
  headerAction,
  footer,
  padding = 'normal',
  className = '',
  children,
}: StageCardProps) {
  const padClass = padding === 'compact' ? 'p-3 sm:p-4' : 'p-3.5 sm:p-5';
  const hasHeader = Boolean(title || hint || eyebrow || headerAction);

  return (
    <section className={`cardstock-card rounded-2xl overflow-hidden ${className}`}>
      {accentColor && (
        <div className="h-1.5 w-full" style={{ backgroundColor: accentColor }} aria-hidden="true" />
      )}

      <div className={padClass}>
        {hasHeader && (
          <div className="flex items-start justify-between gap-3 mb-2.5 sm:mb-3.5">
            <div className="min-w-0">
              {eyebrow && (
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-0.5">
                  {eyebrow}
                </div>
              )}
              {title && (
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1F2430] leading-snug">
                  {title}
                </h2>
              )}
              {hint && <p className="text-xs sm:text-sm text-[#525B6E] mt-0.5 leading-snug">{hint}</p>}
            </div>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
        )}

        <div>{children}</div>

        {footer && (
          <div className="mt-3.5 pt-3 border-t border-[#EDE7DC] flex flex-wrap items-center gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  PrimaryButton & SecondaryButton                                           */
/* -------------------------------------------------------------------------- */

export type PrimaryButtonTone =
  | 'cobalt'
  | 'ink'
  | 'emerald'
  | 'coral'
  | 'amber'
  | 'plum'
  | 'teal';

const PRIMARY_TONE_CLASSES: Record<PrimaryButtonTone, string> = {
  cobalt: 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border-[#1D4ED8]',
  ink: 'bg-[#1F2430] hover:bg-[#11151D] text-white border-[#1F2430]',
  emerald: 'bg-[#047857] hover:bg-[#065F46] text-white border-[#047857]',
  coral: 'bg-[#BE123C] hover:bg-[#9F1239] text-white border-[#BE123C]',
  amber: 'bg-[#B45309] hover:bg-[#92400E] text-white border-[#B45309]',
  plum: 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white border-[#6D28D9]',
  teal: 'bg-[#0F766E] hover:bg-[#115E59] text-white border-[#0F766E]',
};

const BUTTON_SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-5 py-3.5 text-base rounded-xl gap-2',
};

export interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: PrimaryButtonTone;
  /** Optional custom hex color (auto-darkened via getAccessibleBadgeBg for >= 4.5:1 white text contrast) */
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

export function PrimaryButton({
  tone = 'cobalt',
  accentColor,
  size = 'md',
  fullWidth = false,
  icon,
  trailingIcon,
  type = 'button',
  className = '',
  style,
  disabled,
  children,
  ...rest
}: PrimaryButtonProps) {
  const accessibleAccent = accentColor ? getAccessibleBadgeBg(accentColor) : undefined;
  const colorStyle = accessibleAccent
    ? { backgroundColor: accessibleAccent, borderColor: accessibleAccent, ...style }
    : style;

  return (
    <button
      type={type}
      disabled={disabled}
      style={colorStyle}
      className={`inline-flex items-center justify-center font-bold border shadow-xs transition active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
        BUTTON_SIZE_CLASSES[size]
      } ${
        accessibleAccent
          ? 'text-white hover:brightness-95'
          : PRIMARY_TONE_CLASSES[tone]
      } ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
      {trailingIcon && <span className="shrink-0 inline-flex items-center">{trailingIcon}</span>}
    </button>
  );
}

export type SecondaryButtonVariant = 'outline' | 'warm' | 'ghost' | 'danger';

const SECONDARY_VARIANT_CLASSES: Record<SecondaryButtonVariant, string> = {
  outline: 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]',
  warm: 'bg-[#F5EFE6] text-[#1F2430] border-[#D3C9B8] hover:bg-[#EAE1D3]',
  ghost: 'bg-transparent text-[#374151] border-transparent hover:bg-[#F5EFE6] hover:text-[#1F2430]',
  danger: 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] hover:bg-[#FFE4E6]',
};

export interface SecondaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: SecondaryButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

export function SecondaryButton({
  variant = 'outline',
  size = 'md',
  fullWidth = false,
  icon,
  trailingIcon,
  type = 'button',
  className = '',
  disabled,
  children,
  ...rest
}: SecondaryButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-bold border transition active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
        BUTTON_SIZE_CLASSES[size]
      } ${SECONDARY_VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
      {trailingIcon && <span className="shrink-0 inline-flex items-center">{trailingIcon}</span>}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  ConfirmButton (2-Tap Destructive Guard)                                   */
/* -------------------------------------------------------------------------- */

export interface ConfirmButtonProps {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

const CONFIRM_SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs rounded-xl gap-1.5 min-h-[34px]',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2 min-h-[40px]',
};

export function ConfirmButton({
  label,
  confirmLabel = 'Tap again to confirm',
  onConfirm,
  icon,
  size = 'sm',
  fullWidth = false,
  disabled = false,
  className = '',
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  useEffect(() => {
    if (disabled && armed) {
      clearTimer();
      setArmed(false);
    }
  }, [disabled, armed]);

  const handleClick = () => {
    if (disabled) return;
    if (!armed) {
      setArmed(true);
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setArmed(false);
      }, 4000);
      return;
    }
    clearTimer();
    setArmed(false);
    onConfirm();
  };

  const renderedIcon = armed ? <AlertTriangle className="w-3.5 h-3.5" /> : icon;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      aria-live="polite"
      className={`inline-flex items-center justify-center font-bold border transition active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
        CONFIRM_SIZE_CLASSES[size]
      } ${
        armed
          ? 'bg-[#BE123C] hover:bg-[#9F1239] text-white border-[#BE123C] shadow-xs'
          : 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] hover:bg-[#FFE4E6]'
      } ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {renderedIcon && <span className="shrink-0 inline-flex items-center">{renderedIcon}</span>}
      <span>{armed ? confirmLabel : label}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  OptionsDisclosure                                                         */
/* -------------------------------------------------------------------------- */

export interface OptionsDisclosureProps {
  /** Drawer toggle label (default: "Options") */
  label?: string;
  /** Concise active-settings summary shown while collapsed (e.g. "60s · Classic" or ["60s", "Classic"]) */
  summary?: string | string[];
  /** Collapsed by default for progressive disclosure */
  defaultOpen?: boolean;
  /** Optional controlled open state */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function OptionsDisclosure({
  label = 'Options',
  summary,
  defaultOpen = false,
  open,
  onOpenChange,
  icon,
  className = '',
  children,
}: OptionsDisclosureProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const contentId = useId();
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  const summaryText = Array.isArray(summary)
    ? summary.filter(Boolean).join(' · ')
    : summary;

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      className={`rounded-xl border border-[#D8D0C2] bg-[#FAF7F2] overflow-hidden ${className}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls={contentId}
        className="w-full px-3 py-2 min-h-[36px] flex items-center justify-between gap-2 text-left hover:bg-[#F5EFE6] transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-[#525B6E] shrink-0">
            {icon ?? <SlidersHorizontal className="w-4 h-4" />}
          </span>
          <span className="text-xs sm:text-sm font-bold text-[#1F2430] shrink-0">{label}</span>
          {summaryText && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#374151] border border-[#E5DFD3] truncate">
              {summaryText}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#525B6E] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={contentId}
          className="px-3 pb-3 pt-2.5 border-t border-[#E5DFD3] bg-white space-y-3"
        >
          {children}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ChoicePills & ChoiceGrid                                                  */
/* -------------------------------------------------------------------------- */

export interface ChoiceOption<T extends string | number = string> {
  value: T;
  label: string;
  sublabel?: string;
  badge?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

type SingleChoiceProps<T extends string | number> = {
  multiple?: false;
  value: T;
  onChange: (next: T) => void;
};

type MultiChoiceProps<T extends string | number> = {
  multiple: true;
  value: T[];
  onChange: (next: T[]) => void;
};

export type ChoicePillsProps<T extends string | number = string> = {
  options: ChoiceOption<T>[];
  label?: string;
  accentColor?: string;
  size?: 'sm' | 'md';
  wrap?: boolean;
  className?: string;
} & (SingleChoiceProps<T> | MultiChoiceProps<T>);

export function ChoicePills<T extends string | number = string>(props: ChoicePillsProps<T>) {
  const {
    options,
    label,
    accentColor,
    size = 'md',
    wrap = true,
    className = '',
  } = props;

  const selectedBg = accentColor ? getAccessibleBadgeBg(accentColor) : '#1F2430';

  const isSelected = (val: T): boolean => {
    if (props.multiple) {
      return props.value.includes(val);
    }
    return props.value === val;
  };

  const handleSelect = (val: T) => {
    if (props.multiple) {
      const exists = props.value.includes(val);
      const next = exists
        ? props.value.filter((v) => v !== val)
        : [...props.value, val];
      props.onChange(next);
    } else {
      props.onChange(val);
    }
  };

  const sizeClass =
    size === 'sm' ? 'px-2.5 py-1.5 text-xs rounded-lg' : 'px-3.5 py-2 text-xs sm:text-sm rounded-xl';

  return (
    <div className={className}>
      {label && (
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
          {label}
        </div>
      )}
      <div
        role={props.multiple ? 'group' : 'radiogroup'}
        aria-label={label}
        className={`flex gap-1.5 ${wrap ? 'flex-wrap' : 'overflow-x-auto pb-1'}`}
      >
        {options.map((opt) => {
          const active = isSelected(opt.value);
          return (
            <button
              key={String(opt.value)}
              type="button"
              role={props.multiple ? undefined : 'radio'}
              aria-checked={props.multiple ? undefined : active}
              aria-pressed={props.multiple ? active : undefined}
              disabled={opt.disabled}
              onClick={() => handleSelect(opt.value)}
              style={active ? { backgroundColor: selectedBg, borderColor: selectedBg } : undefined}
              className={`inline-flex items-center justify-center gap-1.5 font-bold border transition active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed ${sizeClass} ${
                active
                  ? 'text-white shadow-2xs'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              {opt.icon && <span className="shrink-0">{opt.icon}</span>}
              <span>{opt.label}</span>
              {opt.badge && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]'
                  }`}
                >
                  {opt.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type ChoiceGridProps<T extends string | number = string> = {
  options: ChoiceOption<T>[];
  label?: string;
  columns?: 2 | 3 | 4;
  accentColor?: string;
  className?: string;
} & (SingleChoiceProps<T> | MultiChoiceProps<T>);

const GRID_COL_CLASSES: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
};

export function ChoiceGrid<T extends string | number = string>(props: ChoiceGridProps<T>) {
  const { options, label, columns = 2, accentColor, className = '' } = props;
  const activeBorder = accentColor ? getAccessibleBadgeBg(accentColor) : '#1D4ED8';

  const isSelected = (val: T): boolean => {
    if (props.multiple) {
      return props.value.includes(val);
    }
    return props.value === val;
  };

  const handleSelect = (val: T) => {
    if (props.multiple) {
      const exists = props.value.includes(val);
      const next = exists
        ? props.value.filter((v) => v !== val)
        : [...props.value, val];
      props.onChange(next);
    } else {
      props.onChange(val);
    }
  };

  return (
    <div className={className}>
      {label && (
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
          {label}
        </div>
      )}
      <div
        role={props.multiple ? 'group' : 'radiogroup'}
        aria-label={label}
        className={`grid gap-2 ${GRID_COL_CLASSES[columns]}`}
      >
        {options.map((opt) => {
          const active = isSelected(opt.value);
          return (
            <button
              key={String(opt.value)}
              type="button"
              role={props.multiple ? undefined : 'radio'}
              aria-checked={props.multiple ? undefined : active}
              aria-pressed={props.multiple ? active : undefined}
              disabled={opt.disabled}
              onClick={() => handleSelect(opt.value)}
              style={active ? { borderColor: activeBorder } : undefined}
              className={`text-left rounded-xl p-3 border-2 transition active:scale-[0.985] disabled:opacity-45 disabled:cursor-not-allowed flex flex-col justify-between gap-1 ${
                active
                  ? 'bg-[#EFF6FF] text-[#1F2430] shadow-2xs'
                  : 'bg-white text-[#1F2430] border-[#E5DFD3] hover:bg-[#FAF7F2] hover:border-[#D3C9B8]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div className="flex items-center gap-1.5 min-w-0">
                  {opt.icon && <span className="shrink-0 text-[#1F2430]">{opt.icon}</span>}
                  <span className="font-bold text-sm text-[#1F2430] leading-tight">
                    {opt.label}
                  </span>
                </div>
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white border-[#D3C9B8]'
                  }`}
                  style={active ? { backgroundColor: activeBorder } : undefined}
                  aria-hidden="true"
                >
                  {active && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
              </div>
              {opt.sublabel && (
                <span className="text-xs text-[#525B6E] leading-snug">{opt.sublabel}</span>
              )}
              {opt.badge && (
                <span className="self-start mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-[#1F2430] border border-[#E5DFD3]">
                  {opt.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  PassPhoneCard                                                             */
/* -------------------------------------------------------------------------- */

export interface PassPhoneCardProps {
  /** Player who should hold the phone right now (e.g. "Maya") */
  playerName?: string;
  /** Optional progress pill (e.g. "Player 2 of 6") */
  stepBadge?: string;
  /** Optional marker color matching the player's marker */
  markerColorId?: MarkerColorId;
  /** 'tap' = tap to reveal + tap done to hide (default); 'hold' = press & hold to peek */
  mode?: 'tap' | 'hold';
  /** Custom heading while locked (defaults to "Pass to [playerName]") */
  title?: string;
  /** Concise 1-line hint while locked */
  hint?: string;
  /** Custom label for reveal button */
  revealLabel?: string;
  /** Custom label for hide/pass button in tap mode */
  doneLabel?: string;
  /** Fired when player clicks Hide & Pass in tap mode */
  onDone?: () => void;
  /** Optional callback fired when secret is revealed */
  onReveal?: () => void;
  /** Changing this value automatically re-locks the card */
  resetKey?: string | number;
  className?: string;
  /** Secret content rendered ONLY while revealed */
  children: React.ReactNode;
}

export function PassPhoneCard({
  playerName,
  stepBadge,
  markerColorId = 'cobalt',
  mode = 'tap',
  title,
  hint = 'Make sure nobody else can see the screen.',
  revealLabel,
  doneLabel = 'Hide & Pass Phone',
  onDone,
  onReveal,
  resetKey,
  className = '',
  children,
}: PassPhoneCardProps) {
  const [revealed, setRevealed] = useState(false);
  const { mode: roomMode, setRoomModalOpen } = useRoom();
  const color = getMarkerColor(markerColorId);

  useEffect(() => {
    setRevealed(false);
  }, [resetKey]);

  useEffect(() => {
    if (!revealed || mode !== 'hold') return;
    const lock = () => setRevealed(false);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        setRevealed(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') setRevealed(false);
    };
    window.addEventListener('pointerup', lock, true);
    window.addEventListener('pointercancel', lock, true);
    window.addEventListener('mouseup', lock, true);
    window.addEventListener('touchend', lock, true);
    window.addEventListener('touchcancel', lock, true);
    window.addEventListener('blur', lock);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', lock, true);
      window.removeEventListener('pointercancel', lock, true);
      window.removeEventListener('mouseup', lock, true);
      window.removeEventListener('touchend', lock, true);
      window.removeEventListener('touchcancel', lock, true);
      window.removeEventListener('blur', lock);
      window.removeEventListener('keyup', onKeyUp, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [revealed, mode]);

  const resolvedTitle = title ?? (playerName ? `Pass to ${playerName}` : 'Pass the Phone');
  const resolvedRevealLabel =
    revealLabel ??
    (mode === 'hold'
      ? playerName
        ? `Hold to Peek (${playerName})`
        : 'Hold to Peek'
      : 'Tap to Reveal');

  const triggerReveal = () => {
    setRevealed(true);
    onReveal?.();
  };

  const handleHideAndDone = () => {
    setRevealed(false);
    onDone?.();
  };

  return (
    <div className={`cardstock-card rounded-2xl overflow-hidden ${className}`}>
      <div className="h-1.5 w-full" style={{ backgroundColor: color.hex }} aria-hidden="true" />
      <div className="p-4 sm:p-5">
        {/* Compact status row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
            style={{
              backgroundColor: color.softBg,
              color: color.softText,
              borderColor: color.borderHex,
            }}
          >
            {playerName ? `${playerName}'s Turn` : 'Private View'}
          </span>
          {stepBadge && (
            <span className="text-xs font-bold text-[#525B6E] tabular-nums">{stepBadge}</span>
          )}
        </div>

        {!revealed ? (
          <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] px-4 py-6 text-center">
            <div
              className="mx-auto mb-2.5 w-11 h-11 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: color.softBg,
                color: color.softText,
                borderColor: color.borderHex,
              }}
            >
              <EyeOff className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#1F2430] leading-tight">
              {resolvedTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#525B6E] mt-1 mb-5 max-w-sm mx-auto">{hint}</p>

            {mode === 'hold' ? (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerReveal();
                }}
                onPointerUp={() => setRevealed(false)}
                onPointerCancel={() => setRevealed(false)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    triggerReveal();
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
                className="w-full sm:w-auto select-none touch-none inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-base text-white shadow-sm transition active:scale-[0.98]"
                style={{ backgroundColor: color.buttonBg }}
              >
                <Hand className="w-5 h-5" />
                {resolvedRevealLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={triggerReveal}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-base text-white shadow-sm transition hover:brightness-95 active:scale-[0.98]"
                style={{ backgroundColor: color.buttonBg }}
              >
                <Eye className="w-5 h-5" />
                {resolvedRevealLabel}
              </button>
            )}

            {roomMode === 'solo' && (
              <p className="mt-4 pt-3 border-t border-[#E5DFD3] text-[11px] font-medium text-[#525B6E] flex items-center justify-center gap-1.5 flex-wrap">
                <span>Everyone have a phone?</span>
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(true)}
                  className="font-extrabold text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2"
                >
                  Switch to Live Table
                </button>
              </p>
            )}
          </div>
        ) : (
          <div
            className="rounded-xl border-2 bg-white p-4 sm:p-5 select-none"
            style={{ borderColor: color.hex }}
            onPointerUp={mode === 'hold' ? () => setRevealed(false) : undefined}
            onPointerLeave={mode === 'hold' ? () => setRevealed(false) : undefined}
          >
            <div className="min-h-[96px] flex flex-col justify-center">{children}</div>

            <div className="mt-4 pt-3.5 border-t border-[#EDE7DC] flex flex-wrap items-center justify-between gap-2.5">
              {mode === 'hold' ? (
                <>
                  <span className="text-xs font-semibold text-[#525B6E]">
                    Release anywhere to lock
                  </span>
                  <SecondaryButton size="sm" variant="warm" onClick={() => setRevealed(false)}>
                    Hide
                  </SecondaryButton>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleHideAndDone}
                  className="w-full sm:w-auto ml-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] transition active:scale-[0.985]"
                >
                  <EyeOff className="w-4 h-4" />
                  <span>{doneLabel}</span>
                  {onDone && <ArrowRight className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  InlineTip & CompactStat                                                   */
/* -------------------------------------------------------------------------- */

export type InlineTipTone = 'neutral' | 'info' | 'warm' | 'success' | 'danger';

const INLINE_TIP_CLASSES: Record<InlineTipTone, string> = {
  neutral: 'bg-[#FAF7F2] border-[#E5DFD3] text-[#374151]',
  info: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]',
  warm: 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]',
  success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
  danger: 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]',
};

export interface InlineTipProps {
  tone?: InlineTipTone;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function InlineTip({
  tone = 'neutral',
  icon,
  action,
  className = '',
  children,
}: InlineTipProps) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold leading-snug ${INLINE_TIP_CLASSES[tone]} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="shrink-0 opacity-85">{icon ?? <Info className="w-3.5 h-3.5" />}</span>
        <span className="min-w-0">{children}</span>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export type CompactStatTone = 'neutral' | 'cobalt' | 'emerald' | 'amber' | 'coral' | 'plum';

const COMPACT_STAT_CLASSES: Record<CompactStatTone, string> = {
  neutral: 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430]',
  cobalt: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]',
  emerald: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
  amber: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  coral: 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]',
  plum: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#5B21B6]',
};

export interface CompactStatProps {
  label: string;
  value: React.ReactNode;
  tone?: CompactStatTone;
  icon?: React.ReactNode;
  className?: string;
}

export function CompactStat({
  label,
  value,
  tone = 'neutral',
  icon,
  className = '',
}: CompactStatProps) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${COMPACT_STAT_CLASSES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0 opacity-85">{icon}</span>}
      <span className="font-semibold opacity-75">{label}</span>
      <span className="font-extrabold tabular-nums">{value}</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  CollapsiblePanel                                                          */
/* -------------------------------------------------------------------------- */

export interface CollapsiblePanelProps {
  /** Heading for secondary content (e.g. "Round History", "Standings", "Scoring Key") */
  title: React.ReactNode;
  /** Optional compact count or status pill shown while collapsed */
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  /** Collapsed by default for progressive disclosure */
  defaultOpen?: boolean;
  /** Optional controlled open state */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}

export function CollapsiblePanel({
  title,
  badge,
  icon,
  defaultOpen = false,
  open,
  onOpenChange,
  className = '',
  children,
}: CollapsiblePanelProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const contentId = useId();
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <section className={`cardstock-card rounded-2xl overflow-hidden ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls={contentId}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left bg-[#FAF7F2] hover:bg-[#F5EFE6] transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-[#525B6E] shrink-0">{icon}</span>}
          <span className="font-display text-sm sm:text-base font-bold text-[#1F2430] truncate">
            {title}
          </span>
          {badge !== undefined && badge !== null && badge !== '' && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#374151] border border-[#E5DFD3] tabular-nums shrink-0">
              {badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#525B6E] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={contentId}
          className="px-4 py-3.5 border-t border-[#EDE7DC] bg-white"
        >
          {children}
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  CompactScoreStrip                                                         */
/* -------------------------------------------------------------------------- */

export interface ScoreStripItem {
  label: string;
  value: React.ReactNode;
  tone?: CompactStatTone;
  /** Optional marker dot hex color (great for team names) */
  dotColor?: string;
  /** Highlights the active team/player cleanly */
  highlight?: boolean;
}

export interface CompactScoreStripProps {
  /** Compact metrics/team scores rendered on one tight bar */
  items?: ScoreStripItem[];
  /** Optional left-side slot (e.g. "Rd 1/8") */
  left?: React.ReactNode;
  /** Optional right-side slot (e.g. compact status or quick action) */
  right?: React.ReactNode;
  className?: string;
}

export function CompactScoreStrip({
  items = [],
  left,
  right,
  className = '',
}: CompactScoreStripProps) {
  return (
    <div
      className={`rounded-xl bg-white/95 border border-[#E5DFD3] px-2.5 py-1.5 shadow-2xs flex flex-wrap items-center justify-between gap-1.5 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {left && (
          <span className="text-xs font-extrabold text-[#1F2430] tabular-nums shrink-0">
            {left}
          </span>
        )}
        {items.map((item, idx) => {
          const toneClasses = item.tone
            ? COMPACT_STAT_CLASSES[item.tone]
            : item.highlight
              ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
              : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430]';
          return (
            <span
              key={`${item.label}-${idx}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs ${toneClasses}`}
            >
              {item.dotColor && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.dotColor }}
                  aria-hidden="true"
                />
              )}
              <span className="font-semibold opacity-80 truncate max-w-[120px]">{item.label}</span>
              <span className="font-extrabold tabular-nums">{item.value}</span>
            </span>
          );
        })}
      </div>

      {right && <div className="shrink-0 flex items-center gap-1.5">{right}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  ShowTableButton ("Show the Table" Big-Type Mode)                          */
/* -------------------------------------------------------------------------- */

export interface ShowTableButtonProps {
  title?: string;
  subtitle?: string;
  label?: string;
  accentColor?: string;
  children: React.ReactNode;
  className?: string;
}

export function ShowTableButton({
  title,
  subtitle,
  label = 'Show Table',
  accentColor,
  children,
  className = '',
}: ShowTableButtonProps) {
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    setFlipped(false);
  };

  const iconColor = accentColor ? getAccessibleBadgeBg(accentColor) : '#1D4ED8';

  const overlay = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `${title} tabletop display` : 'Tabletop display'}
      className="fixed inset-0 z-50 bg-[#FAF7F2] flex flex-col"
    >
      {accentColor && (
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
      )}

      {/* Top Control Bar */}
      <div className="shrink-0 bg-white border-b border-[#E5DFD3] px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
        <div className="min-w-0">
          {title && (
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1F2430] truncate leading-tight">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-[11px] sm:text-xs font-semibold text-[#525B6E] truncate leading-tight">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-pressed={flipped}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition active:scale-[0.98] ${
              flipped
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
          >
            <RotateCw className={`w-3.5 h-3.5 transition-transform ${flipped ? 'rotate-180' : ''}`} />
            <span>Rotate 180°</span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close tabletop display"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#1F2430] text-white hover:bg-[#11151D] transition active:scale-[0.98]"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Centered Oversized Tabletop Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex items-center justify-center">
        <div
          className="w-full max-w-5xl mx-auto transition-transform duration-300 ease-out"
          style={{ transform: flipped ? 'rotate(180deg)' : undefined }}
        >
          {children}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition active:scale-[0.98] shrink-0 ${className}`}
        title={title ? `Show ${title} fullscreen for the table` : 'Show fullscreen for the table'}
      >
        <Maximize2 className="w-3.5 h-3.5 shrink-0" style={{ color: iconColor }} />
        <span>{label}</span>
      </button>

      {overlay && typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  RoundEndCard                                                              */
/* -------------------------------------------------------------------------- */

const GAME_SLUG_ALIASES: Record<string, string> = {
  medium: 'word-bridges',
  'phantom-ink': 'invisible-ink',
};

function detectActiveGameFromLocation() {
  if (typeof window === 'undefined') return null;
  const hashMatch = window.location.hash.match(/^#\/game\/([^/?#]+)/);
  const pathMatch = window.location.pathname.match(/\/game\/([^/?#]+)/);
  const rawSlug = hashMatch?.[1] ?? pathMatch?.[1];
  if (!rawSlug) return null;
  const decoded = decodeURIComponent(rawSlug);
  const normalized = GAME_SLUG_ALIASES[decoded] ?? decoded;
  return GAME_CATALOG.find((g) => g.id === normalized) ?? null;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type RoundEndTone = 'emerald' | 'cobalt' | 'amber' | 'coral' | 'plum' | 'neutral';

const ROUND_END_STYLES: Record<
  RoundEndTone,
  { bar: string; iconBg: string; iconText: string; border: string; buttonTone: PrimaryButtonTone }
> = {
  emerald: {
    bar: '#059669',
    iconBg: '#ECFDF5',
    iconText: '#065F46',
    border: '#A7F3D0',
    buttonTone: 'emerald',
  },
  cobalt: {
    bar: '#2563EB',
    iconBg: '#EFF6FF',
    iconText: '#1E40AF',
    border: '#BFDBFE',
    buttonTone: 'cobalt',
  },
  amber: {
    bar: '#D97706',
    iconBg: '#FFFBEB',
    iconText: '#92400E',
    border: '#FDE68A',
    buttonTone: 'amber',
  },
  coral: {
    bar: '#E11D48',
    iconBg: '#FFF1F2',
    iconText: '#9F1239',
    border: '#FECDD3',
    buttonTone: 'coral',
  },
  plum: {
    bar: '#7C3AED',
    iconBg: '#F5F3FF',
    iconText: '#5B21B6',
    border: '#DDD6FE',
    buttonTone: 'plum',
  },
  neutral: {
    bar: '#1F2430',
    iconBg: '#FAF7F2',
    iconText: '#1F2430',
    border: '#E5DFD3',
    buttonTone: 'ink',
  },
};

export interface RoundEndAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  tone?: PrimaryButtonTone;
  disabled?: boolean;
}

export interface RoundEndCardProps {
  /** Compact kicker above headline (e.g. "Round 3 Complete") */
  eyebrow?: React.ReactNode;
  /** Result headline (e.g. "Bullseye! +4 Points") */
  title: React.ReactNode;
  /** Concise 1-line summary */
  detail?: React.ReactNode;
  tone?: RoundEndTone;
  icon?: React.ReactNode;
  /** Single primary CTA ("Next Round" / "Play Again"). Optional when waitingMessage is provided. */
  primaryAction?: RoundEndAction;
  /** Optional secondary action ("Reset Match" / "Change Options") */
  secondaryAction?: Omit<RoundEndAction, 'tone'>;
  /** Calm live status strip shown in place of the primary button (ideal for Live Table Guests) */
  waitingMessage?: string;
  /** Suppress the built-in "Log to Hall of Fame" quick-logger (also auto-hidden for Live Table Guests) */
  hideHallOfFame?: boolean;
  /** Optional compact award chips or breakdown */
  children?: React.ReactNode;
  className?: string;
}

export function RoundEndCard({
  eyebrow,
  title,
  detail,
  tone = 'emerald',
  icon,
  primaryAction,
  secondaryAction,
  waitingMessage,
  hideHallOfFame = false,
  children,
  className = '',
}: RoundEndCardProps) {
  const palette = ROUND_END_STYLES[tone];
  const { addEntry } = useLeaderboard();
  const { players } = useParty();
  const { mode: roomMode, requestSync } = useRoom();

  const activeGame = useMemo(() => detectActiveGameFromLocation(), []);
  const showHallOfFame = Boolean(activeGame && !hideHallOfFame && roomMode !== 'guest');
  const defaultWinnerName = useMemo(() => {
    if (players.length === 0) return '';
    const topScorer = [...players].sort((a, b) => b.score - a.score)[0];
    if (topScorer && topScorer.score > 0) return topScorer.name;
    return players[0]?.name ?? '';
  }, [players]);

  const [hofFormOpen, setHofFormOpen] = useState(false);
  const [hofSaved, setHofSaved] = useState(false);
  const [winnerInput, setWinnerInput] = useState(defaultWinnerName);
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    if (!hofFormOpen && !hofSaved) {
      setWinnerInput(defaultWinnerName);
    }
  }, [defaultWinnerName, hofFormOpen, hofSaved]);

  const handleSaveToHallOfFame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGame || hofSaved) return;

    const config = getLeaderboardConfig(activeGame.id);
    const cleanWinner = winnerInput.trim() || defaultWinnerName || 'Table Winner';
    const cleanNote = noteInput.trim();

    // Parse optional leading numeric score (e.g. "25", "11/13", "18 pts - epic round!")
    const numMatch = cleanNote.match(/^-?\d+(?:\.\d+)?/);
    const parsedScore = numMatch ? Number(numMatch[0]) : null;
    const matchedPlayer = players.find(
      (p) => p.name.trim().toLowerCase() === cleanWinner.toLowerCase()
    );

    const playerScore =
      parsedScore !== null
        ? parsedScore
        : matchedPlayer && matchedPlayer.score > 0
          ? matchedPlayer.score
          : undefined;

    const entryPlayers: LeaderboardPlayerScore[] = [
      {
        name: cleanWinner,
        colorId: matchedPlayer?.colorId,
        score: playerScore,
        isWinner: true,
      },
    ];

    const defaultDetails: Record<string, string | number> = {};
    for (const field of config.extraFields) {
      if (field.defaultValue !== undefined) {
        defaultDetails[field.key] = field.defaultValue;
      }
    }

    const fallbackTitleNote = typeof title === 'string' ? title : '';
    const isPureNumber = cleanNote !== '' && /^-?\d+(?:\.\d+)?$/.test(cleanNote);
    const comment = isPureNumber ? fallbackTitleNote : cleanNote || fallbackTitleNote;

    addEntry({
      gameId: activeGame.id,
      date: getLocalTodayIso(),
      players: entryPlayers,
      teamOrGroupScore: parsedScore ?? (playerScore ?? null),
      denominator: config.defaultDenominator ?? null,
      details: defaultDetails,
      comment,
    });

    setHofSaved(true);
    setHofFormOpen(false);
  };

  return (
    <section className={`cardstock-card rounded-2xl overflow-hidden ${className}`}>
      <div className="h-1.5 w-full" style={{ backgroundColor: palette.bar }} aria-hidden="true" />
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: palette.iconBg,
              color: palette.iconText,
              borderColor: palette.border,
            }}
          >
            {icon ?? <Trophy className="w-5 h-5" />}
          </div>
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                {eyebrow}
              </div>
            )}
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1F2430] leading-snug">
              {title}
            </h3>
            {detail && <p className="text-xs sm:text-sm text-[#525B6E] mt-0.5 leading-snug">{detail}</p>}
          </div>
        </div>

        {children && <div className="mt-3.5">{children}</div>}

        {(waitingMessage || primaryAction || secondaryAction) && (
          <div className="mt-4 pt-3.5 border-t border-[#EDE7DC] flex flex-wrap items-center gap-2">
            {waitingMessage ? (
              <div
                role="status"
                aria-live="polite"
                className="w-full rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#059669] opacity-60" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#059669]" />
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-[#1F2430] leading-snug">
                    {waitingMessage}
                  </span>
                </div>
                {roomMode === 'guest' && (
                  <button
                    type="button"
                    onClick={requestSync}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition shrink-0"
                    title="Resync with Host"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#047857]" />
                    <span>Resync</span>
                  </button>
                )}
              </div>
            ) : (
              primaryAction && (
                <PrimaryButton
                  tone={primaryAction.tone ?? palette.buttonTone}
                  onClick={primaryAction.onClick}
                  icon={primaryAction.icon}
                  disabled={primaryAction.disabled}
                  fullWidth={!secondaryAction}
                  className={secondaryAction ? 'flex-1 sm:flex-none' : ''}
                >
                  {primaryAction.label}
                </PrimaryButton>
              )
            )}
            {secondaryAction && (
              <SecondaryButton
                variant="outline"
                onClick={secondaryAction.onClick}
                icon={secondaryAction.icon}
                disabled={secondaryAction.disabled}
              >
                {secondaryAction.label}
              </SecondaryButton>
            )}
          </div>
        )}

        {showHallOfFame && activeGame && (
          <div className="mt-3 pt-2.5 border-t border-[#F0EAE0]">
            {hofSaved ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>Saved to Hall of Fame ✓</span>
              </div>
            ) : !hofFormOpen ? (
              <button
                type="button"
                onClick={() => setHofFormOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>Log to Hall of Fame</span>
              </button>
            ) : (
              <form
                onSubmit={handleSaveToHallOfFame}
                className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                    <Award className="w-3.5 h-3.5" />
                    Log {activeGame.title} to Hall of Fame
                  </span>
                  <button
                    type="button"
                    onClick={() => setHofFormOpen(false)}
                    aria-label="Cancel Hall of Fame log"
                    className="p-1 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#374151] mb-1">
                      Winner / Team
                    </label>
                    <input
                      type="text"
                      value={winnerInput}
                      onChange={(e) => setWinnerInput(e.target.value)}
                      placeholder="e.g. Alex or Team Red"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-xs sm:text-sm font-semibold placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#374151] mb-1">
                      Score / Note <span className="font-medium text-[#6B7280]">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="e.g. 25 pts · Clutch win!"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] text-xs sm:text-sm font-medium placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <PrimaryButton
                    type="submit"
                    size="sm"
                    tone="amber"
                    icon={<Award className="w-3.5 h-3.5" />}
                  >
                    Save to Hall of Fame
                  </PrimaryButton>
                  <SecondaryButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setHofFormOpen(false)}
                  >
                    Cancel
                  </SecondaryButton>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  GuestSyncCard (Live Table Guest Loading / Resync Fallback)                */
/* -------------------------------------------------------------------------- */

export interface GuestSyncCardProps {
  /** Heading while waiting for Host state (default: "Syncing with Host…") */
  title?: string;
  /** Concise helper message */
  message?: string;
  /** Custom resync button label (default: "Tap to Resync") */
  resyncLabel?: string;
  /** Optional custom callback (defaults to useRoom().requestSync) */
  onResync?: () => void;
  className?: string;
}

export function GuestSyncCard({
  title = 'Syncing with Host…',
  message = "Waiting for the Host's screen to share the current round.",
  resyncLabel = 'Tap to Resync',
  onResync,
  className = '',
}: GuestSyncCardProps) {
  const { requestSync, roomCode, connectionStatus } = useRoom();
  const [justRequested, setJustRequested] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const isOffline = connectionStatus === 'disconnected' || connectionStatus === 'error';

  const handleResync = () => {
    (onResync ?? requestSync)();
    setJustRequested(true);
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = setTimeout(() => {
      resetTimerRef.current = null;
      setJustRequested(false);
    }, 1500);
  };

  return (
    <section
      role="status"
      aria-live="polite"
      className={`cardstock-card rounded-2xl p-5 sm:p-6 text-center ${className}`}
    >
      <div
        className={`mx-auto mb-3 w-11 h-11 rounded-xl flex items-center justify-center border ${
          isOffline
            ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
            : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
        }`}
      >
        {isOffline ? (
          <WifiOff className="w-5 h-5" />
        ) : (
          <RefreshCw className="w-5 h-5 animate-spin" />
        )}
      </div>

      <h3 className="font-display text-lg font-extrabold text-[#1F2430] leading-tight">
        {isOffline ? 'Connection Paused' : title}
      </h3>
      <p className="text-xs sm:text-sm text-[#525B6E] mt-1 max-w-sm mx-auto leading-snug">
        {isOffline
          ? 'Your phone disconnected from the Live Table. Tap below to reconnect and pull the latest round.'
          : message}
      </p>

      {roomCode && (
        <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FAF7F2] text-[#374151] border border-[#E5DFD3] tabular-nums">
          <span>Table {roomCode}</span>
        </div>
      )}

      <div className="mt-4">
        <button
          type="button"
          onClick={handleResync}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl text-sm font-bold border shadow-xs transition active:scale-[0.985] ${
            isOffline
              ? 'bg-[#BE123C] hover:bg-[#9F1239] text-white border-[#BE123C]'
              : 'bg-[#1F2430] hover:bg-[#11151D] text-white border-[#1F2430]'
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${justRequested ? 'animate-spin' : ''}`} />
          <span>{justRequested ? 'Sync Requested…' : resyncLabel}</span>
        </button>
      </div>
    </section>
  );
}
