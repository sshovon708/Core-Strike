import type { ReactNode } from "react";

type FloatingFieldProps = {
  id: string;
  label: string;
  children: ReactNode;
  className?: string;
};

export function FloatingField({
  id,
  label,
  children,
  className = "",
}: FloatingFieldProps) {
  const labelParts = label.split(/(\s+)/).filter(Boolean);
  let characterIndex = 0;

  return (
    <div className={`floating-field ${className}`}>
      {children}
      <label htmlFor={id} className="floating-label">
        <span className="sr-only">{label}</span>
        <span aria-hidden="true" className="floating-label-text">
          {labelParts.map((part, partIndex) =>
            /^\s+$/.test(part) ? (
              <span
                key={`${partIndex}-space`}
                aria-hidden="true"
                className="floating-label-space"
              />
            ) : (
              <span key={`${partIndex}-${part}`} className="floating-label-word">
                {Array.from(part).map((character) => {
                  const index = characterIndex++;

                  return (
                    <span
                      key={`${index}-${character}`}
                      className="floating-label-char"
                      style={{ transitionDelay: `${index * 24}ms` }}
                    >
                      {character}
                    </span>
                  );
                })}
              </span>
            ),
          )}
        </span>
      </label>
    </div>
  );
}

export const floatingControlClass =
  "floating-control placeholder:text-transparent";
