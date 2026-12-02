import { useEffect, useRef, useState } from "react";

import {
  Check,
  ChevronDown,
  Globe2,
  Languages,
} from "lucide-react";

// ==========================================
// AVAILABLE LANGUAGES
// ==========================================

const languages = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "mr", label: "Marathi" },
];

// ==========================================
// GET CURRENT LANGUAGE
// ==========================================

function getCurrentLang(): string {
  const match = document.cookie.match(
    /googtrans=\/en\/(\w+)/,
  );

  return (
    languages.find(
      (language) => language.code === match?.[1],
    )?.code ?? "en"
  );
}

// ==========================================
// CHANGE LANGUAGE
// ==========================================

function setLang(lang: string) {
  if (lang === getCurrentLang()) return;

  if (lang === "en") {
    // Remove the cookie to return to the original text.
    document.cookie =
      "googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";

    document.cookie =
      `googtrans=; path=/; domain=${location.hostname}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  } else {
    document.cookie =
      `googtrans=/en/${lang}; path=/`;

    document.cookie =
      `googtrans=/en/${lang}; path=/; domain=${location.hostname}`;
  }

  window.location.reload();
}

// ==========================================
// LANGUAGE SWITCHER COMPONENT
// ==========================================

export default function GoogleLangSwitcher() {
  const [selectedLanguage] = useState(getCurrentLang);

  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);

  const selected =
    languages.find(
      (language) => language.code === selectedLanguage,
    ) ?? languages[0];

  // Close dropdown when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (
      event: PointerEvent,
    ) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const closeOnEscape = (
      event: KeyboardEvent,
    ) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener(
      "pointerdown",
      closeOnOutsideClick,
    );

    document.addEventListener(
      "keydown",
      closeOnEscape,
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        closeOnOutsideClick,
      );

      document.removeEventListener(
        "keydown",
        closeOnEscape,
      );
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="notranslate relative w-full min-w-0 shrink-0"
      translate="no"
    >
      {/* Language selector button */}

      <button
        ref={triggerRef}
        type="button"
        aria-label={`Translate page. Current language: ${selected.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className={`
          flex h-10 w-full min-w-0 shrink-0
          items-center justify-between gap-1.5
          whitespace-nowrap rounded-lg border
          px-2.5 text-brand-dark
          transition-colors
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-brand-primary/30
          ${
            open
              ? "border-brand-primary/30 bg-brand-light text-brand-primary"
              : "border-line-default bg-surface-card hover:border-brand-primary/30 hover:bg-brand-light"
          }
        `}
      >
        {/* Globe icon */}

        <Globe2
          size={17}
          aria-hidden="true"
          className="shrink-0 text-brand-primary"
        />

        {/* Full selected language name */}

        <span className="flex-1 whitespace-nowrap text-left text-[13px] font-semibold">
          {selected.label}
        </span>

        {/* Dropdown arrow */}

        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`
            shrink-0 text-content-muted
            transition-transform duration-150
            ${open ? "rotate-180" : ""}
          `}
        />
      </button>

      {/* Language dropdown */}

      {open && (
        <div
          role="menu"
          aria-label="Choose translation language"
          className="
            absolute right-0 top-full z-[60]
            mt-2 w-52
            max-w-[calc(100vw-2rem)]
            overflow-hidden rounded-xl
            border border-line-default
            bg-surface-card p-1.5 shadow-xl
          "
        >
          {/* Dropdown heading */}

          <div className="flex items-center gap-2 rounded-lg bg-brand-light px-3 py-2.5">
            <Languages
              size={16}
              className="shrink-0 text-brand-primary"
            />

            <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-dark">
              Translate page
            </span>
          </div>

          {/* Available languages */}

          <div className="space-y-1 py-1.5">
            {languages.map((language) => {
              const isSelected =
                language.code === selectedLanguage;

              return (
                <button
                  key={language.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setOpen(false);
                    setLang(language.code);
                  }}
                  className={`
                    flex min-h-11 w-full
                    items-center justify-between
                    gap-3 rounded-lg border
                    px-3 py-2.5 text-left
                    text-[13px] transition-colors
                    ${
                      isSelected
                        ? "border-brand-primary/20 bg-brand-light font-semibold text-brand-primary"
                        : "border-transparent font-medium text-content-secondary hover:bg-surface-muted hover:text-brand-dark"
                    }
                  `}
                >
                  {/* Complete language name */}

                  <span className="flex-1 whitespace-nowrap">
                    {language.label}
                  </span>

                  {/* Selected language indicator */}

                  {isSelected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
                      <Check
                        size={12}
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Translation attribution */}

          <div className="border-t border-line-default px-2.5 pb-1 pt-2">
            <p className="text-center text-[10px] leading-relaxed text-content-muted">
              Translation by Google
            </p>
          </div>
        </div>
      )}
    </div>
  );
}