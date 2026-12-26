"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

export type StyledSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type StyledSelectProps = {
  id?: string;
  name?: string;
  label?: string;
  ariaLabel?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: readonly StyledSelectOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  variant?: "default" | "compact" | "floating" | "tall";
  menuColumns?: 1 | 2;
};

const variantClasses = {
  default: "h-[2.25rem] w-full px-4 text-sm",
  compact: "h-9 min-w-28 px-3 text-xs",
  floating: "min-h-[3.25rem] w-full px-4 py-3 text-sm",
  tall: "min-h-28 w-full items-start px-4 py-3 text-sm",
} as const;

export default function StyledSelect({
  id,
  name,
  label,
  ariaLabel,
  value,
  defaultValue = "",
  onChange,
  options,
  placeholder,
  required = false,
  disabled = false,
  variant = "default",
  menuColumns = 1,
}: StyledSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [menuPlacement, setMenuPlacement] = useState({
    openAbove: false,
    maxHeight: 256,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const listboxId = useId();
  const selectedValue = value ?? uncontrolledValue;
  const selectedLabel =
    options.find((option) => option.value === selectedValue)?.label ?? placeholder ?? "";
  const hasLabel = Boolean(label);
  const triggerName =
    ariaLabel ??
    (label ? `${label}${selectedLabel.trim() ? `: ${selectedLabel}` : ""}` : undefined);

  const updateMenuPlacement = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const spaceAbove = Math.max(0, rect.top - gap);
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - gap);
    const estimatedHeight = Math.min(256, options.length * 52 + 16);
    const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.min(256, openAbove ? spaceAbove : spaceBelow);

    setMenuPlacement((current) =>
      current.openAbove === openAbove && current.maxHeight === maxHeight
        ? current
        : { openAbove, maxHeight }
    );
  }, [options.length]);

  const openMenu = () => {
    updateMenuPlacement();
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const updatePlacement = () => updateMenuPlacement();
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    updateMenuPlacement();
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    const optionButtons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []
    );
    const selectedButton = optionButtons.find(
      (option) => option.getAttribute("aria-selected") === "true" && !option.disabled
    );
    (selectedButton ?? optionButtons.find((option) => !option.disabled))?.focus();

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [isOpen, updateMenuPlacement]);

  const focusOption = (
    current: HTMLButtonElement,
    direction: "next" | "previous" | "first" | "last"
  ) => {
    const enabledOptions = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []
    ).filter((option) => !option.disabled);
    if (enabledOptions.length === 0) return;

    if (direction === "first") {
      enabledOptions[0].focus();
      return;
    }
    if (direction === "last") {
      enabledOptions[enabledOptions.length - 1].focus();
      return;
    }

    const currentIndex = enabledOptions.indexOf(current);
    const offset = direction === "next" ? 1 : -1;
    const nextIndex =
      (currentIndex + offset + enabledOptions.length) % enabledOptions.length;
    enabledOptions[nextIndex].focus();
  };

  const selectValue = (nextValue: string) => {
    if (value === undefined) setUncontrolledValue(nextValue);
    onChange?.(nextValue);
    setInvalid(false);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 ${hasLabel ? "w-full" : ""}`}
      onBlur={(event) => {
        if (!(event.relatedTarget instanceof Node) || !rootRef.current?.contains(event.relatedTarget)) {
          setIsOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      {label && (
        <span
          id={labelId}
          className="mb-2 block text-xs font-semibold tracking-wide text-foreground/60"
        >
          {label}
        </span>
      )}
      {(name || required) && (
        <select
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          name={name}
          value={selectedValue}
          required={required}
          disabled={disabled}
          onChange={(event) => selectValue(event.currentTarget.value)}
          onInvalid={(event) => {
            event.preventDefault();
            setInvalid(true);
            openMenu();
            triggerRef.current?.focus();
          }}
        >
          {!options.some((option) => option.value === "") && (
            <option value="" disabled={required}>
              {placeholder ?? ""}
            </option>
          )}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled || (required && option.value === "")}
            >
              {option.label}
            </option>
          ))}
        </select>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={triggerName}
        aria-labelledby={triggerName ? undefined : hasLabel ? labelId : undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        data-has-value={selectedValue !== ""}
        disabled={disabled || options.length === 0}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openMenu();
          }
        }}
        className={`styled-select-trigger group flex items-center justify-between text-left text-foreground outline-none transition duration-200 focus-visible:ring-4 focus-visible:ring-orange-500/10 disabled:cursor-not-allowed disabled:opacity-55 ${
          variantClasses[variant]
        } ${
          variant === "floating"
            ? "floating-control"
            : ""
        } ${
          isOpen
            ? "styled-select-trigger-open"
            : ""
        } ${
          invalid ? "styled-select-trigger-invalid focus-visible:ring-red-500/10" : ""
        }`}
      >
        <span className="min-w-0 truncate">{selectedLabel || placeholder || "\u00a0"}</span>
        <svg
          aria-hidden="true"
          className={`ml-2 h-4 w-4 shrink-0 text-foreground/45 transition duration-200 group-hover:text-foreground/70 ${
            isOpen ? "rotate-180 text-orange-300" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </button>
      {invalid && (
        <p role="alert" className="mt-1 text-[11px] text-red-300">
          Please choose an option.
        </p>
      )}
      {isOpen && (
        <div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          aria-label={hasLabel ? undefined : ariaLabel}
          aria-labelledby={hasLabel ? labelId : undefined}
          className={`styled-select-menu-enter absolute left-0 right-0 z-[1000] overflow-y-auto rounded-xl border border-white/10 bg-zinc-950 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)] ${
            menuColumns === 2 ? "grid grid-flow-col grid-cols-2" : ""
          }`}
          style={{
            maxHeight: menuPlacement.maxHeight,
            ...(menuPlacement.openAbove
              ? { bottom: "calc(100% + 0.5rem)" }
              : { top: "calc(100% + 0.5rem)" }),
            ...(menuColumns === 2
              ? { gridTemplateRows: `repeat(${Math.ceil(options.length / 2)}, minmax(2.625rem, auto))` }
              : {}),
          }}
        >
          {options.map((option) => {
            const selected = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                disabled={option.disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectValue(option.value)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    focusOption(
                      event.currentTarget,
                      event.key === "ArrowDown" ? "next" : "previous"
                    );
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    focusOption(event.currentTarget, "first");
                  } else if (event.key === "End") {
                    event.preventDefault();
                    focusOption(event.currentTarget, "last");
                  }
                }}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition duration-150 focus-visible:outline-none focus-visible:border-orange-400/35 focus-visible:bg-orange-500/10 focus-visible:text-orange-100 disabled:cursor-not-allowed disabled:opacity-40 ${
                  selected
                    ? "border-orange-400/25 bg-orange-500/15 text-orange-100"
                    : "border-transparent text-foreground/75 hover:bg-white/[0.06] hover:text-foreground"
                }`}
              >
                <span>{option.label}</span>
                {selected && (
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 text-orange-300"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
