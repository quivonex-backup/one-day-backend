
import {
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from "react";

import type { ValidatorMap } from "../utils/validation";

export function useInlineValidation(
  validators: ValidatorMap,
  immediateValidators: ValidatorMap = {},
) {
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string>
  >({});

  const touched = useRef(new Set<string>());

  function updateError(name: string, message: string) {
    setFieldErrors((previous) => {
      if ((previous[name] || "") === message) {
        return previous;
      }

      const updated = { ...previous };

      if (message) {
        updated[name] = message;
      } else {
        delete updated[name];
      }

      return updated;
    });
  }

  // Runs as the user types.
  function onChangeCapture(
    event: FormEvent<HTMLFormElement>,
  ): void {
    const field = event.target as
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement;

    const name = field.name;

    if (!name || !validators[name]) return;

    if (
      field instanceof HTMLInputElement &&
      field.type === "checkbox"
    ) {
      return;
    }

    const immediateError =
      immediateValidators[name]?.(field.value) || "";

    if (
      immediateError ||
      touched.current.has(name) ||
      fieldErrors[name]
    ) {
      updateError(
        name,
        immediateError || validators[name](field.value),
      );
    }
  }

  // Runs when the user leaves a field.
  function onBlurCapture(
    event: FocusEvent<HTMLFormElement>,
  ): void {
   const field = event.target;

if (
  !(field instanceof HTMLInputElement) &&
  !(field instanceof HTMLTextAreaElement) &&
  !(field instanceof HTMLSelectElement)
) {
  return;
}

    const name = field.name;

    if (!name || !validators[name]) return;

    touched.current.add(name);

    updateError(name, validators[name](field.value));
  }

  // Runs when the user clicks Submit / Save.
  function validateAll(
    values: Record<string, string>,
  ): boolean {
    const errors: Record<string, string> = {};

    for (const [name, value] of Object.entries(values)) {
      if (!validators[name]) continue;

      touched.current.add(name);

      const message = validators[name](value);

      if (message) {
        errors[name] = message;
      }
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  }

  function resetValidation(): void {
    touched.current.clear();
    setFieldErrors({});
  }

  return {
    fieldErrors,
    onChangeCapture,
    onBlurCapture,
    validateAll,
    resetValidation,
  };
}
