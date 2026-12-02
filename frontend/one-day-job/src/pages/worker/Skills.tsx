import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import axios from "axios";

import {
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

import api from "../../services/api";
import jobService from "../../services/jobService";
import profileService from "../../services/profileService";
import NumericValue from "../../components/common/NumericValue";
import { useToast } from "../../components/common/ToastProvider";
import {
  LABEL_PATTERN,
  SKILL_PATTERN,
  normalizeSpaces,
  stripInvalidChars,
  validateText,
} from "../../utils/validation";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface Option {
  id: number;
  name: string;
  is_active?: boolean;
}

interface StoredSkills {
  /** category id, "other" (typed by the user) or "" */
  categoryId: string;
  categoryName: string;
  /** subcategory id, "other" (typed by the user) or "" */
  subcategoryId: string;
  subcategoryName: string;
  selectedSkills: string[];
  isSubmitted: boolean;
}

/** Value used by the "Other" option of the category and subcategory lists. */
const OTHER_VALUE = "other";

const MIN_CUSTOM_LENGTH = 2;
const MAX_CUSTOM_LENGTH = 60;
const MAX_SKILL_LENGTH = 50;
const MAX_SKILLS = 20;

const fieldBase =
  "min-h-10 w-full min-w-0 rounded-ui-input border bg-white px-3 py-2 text-body font-medium text-brand-dark outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-surface-muted";

/** Field classes; turns red when the field has a visible error. */
function fieldClass(error?: string): string {
  return `${fieldBase} ${
    error
      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
      : "border-line-default focus:border-brand-primary focus:ring-brand-light"
  }`;
}

function getStorageKey(): string {
  const userId = sessionStorage.getItem("user_id");
  const email = sessionStorage.getItem("user_email");

  return `oneday:worker-skills:${userId || email || "guest"}`;
}

function emptyStoredSkills(): StoredSkills {
  return {
    categoryId: "",
    categoryName: "",
    subcategoryId: "",
    subcategoryName: "",
    selectedSkills: [],
    isSubmitted: false,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readStoredSkills(): StoredSkills {
  try {
    const raw = localStorage.getItem(getStorageKey());

    if (!raw) return emptyStoredSkills();

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("Invalid saved skills.");
    }

    const value = parsed as Partial<StoredSkills>;

    const selectedSkills = Array.isArray(value.selectedSkills)
      ? value.selectedSkills.filter(
          (skill): skill is string => typeof skill === "string",
        )
      : [];

    return {
      categoryId: asString(value.categoryId),
      categoryName: asString(value.categoryName),
      subcategoryId: asString(value.subcategoryId),
      subcategoryName: asString(value.subcategoryName),
      selectedSkills,
      // Old saved data with skills should also be locked.
      isSubmitted:
        value.isSubmitted === true || selectedSkills.length > 0,
    };
  } catch {
    return emptyStoredSkills();
  }
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | {
          message?: string;
          detail?: string;
        }
      | undefined;

    return (
      data?.message ||
      data?.detail ||
      (error.code === "ERR_NETWORK"
        ? "Unable to connect to the server."
        : "Unable to load data.")
    );
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong.";
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// ==========================================
// VALIDATION
// ==========================================

/**
 * Extra checks that run AFTER the shared validateText() passes.
 * They catch text that is technically allowed but not meaningful,
 * like "....", "1234", "aaaa", "-abc" or "(Plumber".
 */
function extraTextChecks(value: string, label: string): string {
  const text = normalizeSpaces(value);

  if (!text) return "";

  // Needs real letters, not only numbers or symbols.
  const letterCount = (text.match(/\p{L}/gu) ?? []).length;

  if (letterCount < 2) {
    return `${label} must contain at least 2 letters.`;
  }

  // Must start with a letter or a number.
  if (!/^[\p{L}\p{N}]/u.test(text)) {
    return `${label} must start with a letter or a number.`;
  }

  // Must not end with a dangling symbol (+ and # are allowed: C++, C#).
  if (/[&.'(\-]$/.test(text)) {
    return `${label} cannot end with a symbol.`;
  }

  // Same character repeated too many times, like "aaaa".
  if (/(.)\1{3,}/u.test(text)) {
    return `${label} cannot repeat the same character more than 3 times in a row.`;
  }

  // Repeated symbols, like "&&" or "..".
  if (/([&.'()\-])\1/.test(text)) {
    return `${label} contains repeated symbols.`;
  }

  // Brackets must match.
  const open = (text.match(/\(/g) ?? []).length;
  const close = (text.match(/\)/g) ?? []).length;

  if (open !== close) {
    return `${label} has unmatched brackets.`;
  }

  return "";
}

/** Category / subcategory typed by the user. */
function validateLabel(value: string, label: string): string {
  return (
    validateText(value, {
      label,
      required: true,
      min: MIN_CUSTOM_LENGTH,
      max: MAX_CUSTOM_LENGTH,
      letter: true,
      noContact: true,
      pattern: LABEL_PATTERN,
      patternMessage: `${label} can contain only letters, numbers, spaces and & . ' ( ) -`,
    }) || extraTextChecks(value, label)
  );
}

/** A skill typed by the user. */
function validateSkillName(value: string): string {
  return (
    validateText(value, {
      label: "Skill",
      required: true,
      min: MIN_CUSTOM_LENGTH,
      max: MAX_SKILL_LENGTH,
      letter: true,
      noContact: true,
      pattern: SKILL_PATTERN,
      patternMessage:
        "Skill can contain only letters, numbers, spaces and & . + # ' ( ) -",
    }) || extraTextChecks(value, "Skill")
  );
}

/** Red error text on the left and an optional character counter on the right. */
function FieldError({
  message,
  length,
  max,
}: {
  message?: string;
  length?: number;
  max?: number;
}) {
  const showCounter = typeof length === "number" && typeof max === "number";

  if (!message && !showCounter) return null;

  return (
    <div className="mt-1.5 flex items-start justify-between gap-3">
      {message ? (
        <p role="alert" className="text-xs font-medium text-status-danger">
          {message}
        </p>
      ) : (
        <span />
      )}

      {showCounter && (
        <span
          className={`shrink-0 text-xs ${
            length >= max ? "font-semibold text-status-danger" : "text-content-muted"
          }`}
        >
          {length}/{max}
        </span>
      )}
    </div>
  );
}

export default function Skills() {
  const stored = useMemo(() => readStoredSkills(), []);

  // Global popup messages (see ToastProvider)
  const toast = useToast();

  const [savedSkills, setSavedSkills] =
    useState<StoredSkills>(stored);

  const [categories, setCategories] = useState<Option[]>([]);
  const [subcategories, setSubcategories] = useState<Option[]>([]);
  const [skills, setSkills] = useState<Option[]>([]);

  const [categoryId, setCategoryId] = useState(stored.categoryId);
  const [customCategory, setCustomCategory] = useState(
    stored.categoryId === OTHER_VALUE ? stored.categoryName : "",
  );

  const [subcategoryId, setSubcategoryId] = useState(
    stored.subcategoryId,
  );
  const [customSubcategory, setCustomSubcategory] = useState(
    stored.subcategoryId === OTHER_VALUE
      ? stored.subcategoryName
      : "",
  );

  const [selectedSkills, setSelectedSkills] = useState<string[]>(
    stored.selectedSkills,
  );

  // "" = nothing chosen, OTHER_VALUE = user wants to type a skill
  const [skillChoice, setSkillChoice] = useState("");
  const [manualSkill, setManualSkill] = useState("");
  const [manualSkillError, setManualSkillError] = useState("");
  const [manualSkillTouched, setManualSkillTouched] = useState(false);

  const [isEditing, setIsEditing] = useState(!stored.isSubmitted);

  const [loading, setLoading] = useState(true);
  const [loadingSubcategories, setLoadingSubcategories] =
    useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Inline errors show once a field was visited or the user tried to save.
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [subcategoryTouched, setSubcategoryTouched] = useState(false);
  const [saveAttempted, setSaveAttempted] = useState(false);

  // ========================================
  // SHOW ERROR / SUCCESS MESSAGES AS POPUPS
  // ========================================

  useEffect(() => {
    if (!error) return;

    toast.error(error);
    // Clear it so the same message can be shown again next time.
    setError("");
  }, [error, toast]);

  useEffect(() => {
    if (!successMessage) return;

    toast.success(successMessage);
    setSuccessMessage("");
  }, [successMessage, toast]);

  // ========================================
  // LOAD CATEGORIES + SKILLS
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    const loadData = async () => {
      setLoading(true);
      setError("");

      try {
        const [categoryResponse, skillResponse, profileResponse] = await Promise.all([
          api.post<ApiResponse<Option[]>>(
            "/common/job-category/list/",
            {},
            { signal: controller.signal },
          ),
          api.post<ApiResponse<Option[]>>(
            "/common/skill/list/",
            {},
            { signal: controller.signal },
          ),
          api.post<ApiResponse<{ skills?: number[] }>>(
            "/accounts/profile/",
            {},
            { signal: controller.signal },
          ),
        ]);

        if (
          !categoryResponse.data.success ||
          !Array.isArray(categoryResponse.data.data)
        ) {
          throw new Error(
            categoryResponse.data.message ||
              "Unable to load job categories.",
          );
        }

        if (
          !skillResponse.data.success ||
          !Array.isArray(skillResponse.data.data)
        ) {
          throw new Error(
            skillResponse.data.message || "Unable to load skills.",
          );
        }

        if (!profileResponse.data.success) {
          throw new Error(
            profileResponse.data.message ||
              "Unable to load your saved skills.",
          );
        }

        const categoryList = categoryResponse.data.data.filter(
          (item) => item.is_active !== false,
        );
        const skillList = skillResponse.data.data.filter(
          (item) => item.is_active !== false,
        );

        setCategories(categoryList);
        setSkills(skillList);

        if (
          profileResponse.data.success &&
          stored.selectedSkills.length === 0
        ) {
          const remoteSkills = (profileResponse.data.data.skills || [])
            .map((skillId) =>
              skillList.find((skill) => skill.id === skillId)?.name,
            )
            .filter((name): name is string => Boolean(name));

          if (remoteSkills.length > 0) {
            setSavedSkills({
              ...stored,
              selectedSkills: remoteSkills,
              isSubmitted: true,
            });
            setSelectedSkills(remoteSkills);
            setIsEditing(false);
          }
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => controller.abort();
  }, []);

  // ========================================
  // LOAD SUBCATEGORIES WHEN CATEGORY CHANGES
  // ========================================

  useEffect(() => {
    // Nothing to load for "no category" or a category typed by the user.
    if (!categoryId || categoryId === OTHER_VALUE) {
      setSubcategories([]);
      setLoadingSubcategories(false);
      return;
    }

    let active = true;

    setLoadingSubcategories(true);

    jobService
      .getJobSubCategories(Number(categoryId))
      .then((data) => {
        if (active) setSubcategories(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setSubcategories([]);
          setError(getErrorMessage(err));
        }
      })
      .finally(() => {
        if (active) setLoadingSubcategories(false);
      });

    return () => {
      active = false;
    };
  }, [categoryId]);

  // ========================================
  // DERIVED VALUES
  // ========================================

  const isOtherCategory = categoryId === OTHER_VALUE;

  const selectedCategory = categories.find(
    (category) => String(category.id) === categoryId,
  );

  const categoryName = isOtherCategory
    ? normalizeSpaces(customCategory)
    : (selectedCategory?.name ?? "");

  // When the category is typed by the user, the subcategory is typed too.
  const subcategoryIsManual =
    isOtherCategory || subcategoryId === OTHER_VALUE;

  const selectedSubcategory = subcategories.find(
    (subcategory) => String(subcategory.id) === subcategoryId,
  );

  const subcategoryName = subcategoryIsManual
    ? normalizeSpaces(customSubcategory)
    : (selectedSubcategory?.name ?? "");

  // ---- validation of typed category / subcategory ----

  const categoryTextError = isOtherCategory
    ? validateLabel(customCategory, "Category") ||
      (categories.some((category) =>
        sameName(category.name, categoryName),
      )
        ? "This category already exists. Please select it from the list."
        : "")
    : "";

  const subcategoryTextError = subcategoryIsManual
    ? validateLabel(customSubcategory, "Subcategory") ||
      (!isOtherCategory &&
      subcategories.some((subcategory) =>
        sameName(subcategory.name, subcategoryName),
      )
        ? "This subcategory already exists. Please select it from the list."
        : "") ||
      (sameName(subcategoryName, categoryName)
        ? "Subcategory must be different from the category."
        : "")
    : "";

  const categorySelectError =
    saveAttempted && !categoryId ? "Please select your work category." : "";

  const subcategorySelectError =
    saveAttempted && !subcategoryIsManual && !subcategoryId
      ? "Please select your subcategory."
      : "";

  // What the user actually sees under each field.
  const shownCategoryTextError =
    categoryTouched || saveAttempted ? categoryTextError : "";

  const shownSubcategoryTextError =
    subcategoryTouched || saveAttempted ? subcategoryTextError : "";

  const hasCategory = isOtherCategory
    ? categoryName.length >= MIN_CUSTOM_LENGTH && !categoryTextError
    : Boolean(categoryId);

  const hasSubcategory = subcategoryIsManual
    ? subcategoryName.length >= MIN_CUSTOM_LENGTH && !subcategoryTextError
    : subcategoryName.length >= MIN_CUSTOM_LENGTH;

  const canAddSkills = hasCategory && hasSubcategory;

  const skillLimitReached = selectedSkills.length >= MAX_SKILLS;

  const availableSkills = useMemo(
    () =>
      skills.filter(
        (skill) =>
          !selectedSkills.some((selected) =>
            sameName(selected, skill.name),
          ),
      ),
    [skills, selectedSkills],
  );

  // ---- validation of a skill typed by the user ----

  function getManualSkillError(value: string): string {
    const clean = normalizeSpaces(value);

    return (
      validateSkillName(clean) ||
      (selectedSkills.some((selected) => sameName(selected, clean))
        ? "This skill is already added."
        : "") ||
      (skills.some((skill) => sameName(skill.name, clean))
        ? "This skill is already in the list. Please select it from the dropdown."
        : "") ||
      (skillLimitReached ? `You can add up to ${MAX_SKILLS} skills.` : "")
    );
  }

  // Shows while the user types (after the field was visited once).
  const liveManualSkillError =
    manualSkillTouched && manualSkill
      ? getManualSkillError(manualSkill)
      : "";

  const shownManualSkillError = manualSkillError || liveManualSkillError;

  // ========================================
  // HANDLERS
  // ========================================

  function handleCategoryChange(value: string) {
    setSkillChoice("");
    setCategoryId(value);
    setCustomCategory("");
    setCategoryTouched(false);

    // A new category always clears the old subcategory.
    setSubcategoryId("");
    setCustomSubcategory("");
    setSubcategoryTouched(false);

    setManualSkill("");
    setManualSkillError("");
    setManualSkillTouched(false);
    setError("");
    setSuccessMessage("");
  }

  function handleSubcategoryChange(value: string) {
    setSubcategoryId(value);
    setCustomSubcategory("");
    setSubcategoryTouched(false);

    setError("");
    setSuccessMessage("");
  }

  function addSkill(skillName: string) {
    if (!canAddSkills) {
      setError(
        "Please select or enter a category and subcategory before adding skills.",
      );
      return;
    }

    const cleanName = normalizeSpaces(skillName);

    if (!cleanName) return;

    if (skillLimitReached) {
      setError(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }

    const alreadyAdded = selectedSkills.some(
      (selected) =>
        selected.toLowerCase() === cleanName.toLowerCase(),
    );

    if (alreadyAdded) {
      setError("This skill is already added.");
      return;
    }

    setSelectedSkills((previous) => [...previous, cleanName]);

    setManualSkill("");
    setManualSkillError("");
    setManualSkillTouched(false);
    setError("");
    setSuccessMessage("");
  }

  function removeSkill(skillName: string) {
    setSelectedSkills((previous) =>
      previous.filter((skill) => skill !== skillName),
    );

    setSuccessMessage("");
  }

  function addManualSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canAddSkills) {
      setError(
        "Select or enter a category and subcategory before entering a skill manually.",
      );
      return;
    }

    setManualSkillTouched(true);

    const cleanName = normalizeSpaces(manualSkill);
    const validationError = getManualSkillError(cleanName);

    if (validationError) {
      setManualSkillError(validationError);
      // Also show the validation message as a popup.
      toast.error(validationError);
      return;
    }

    setManualSkillError("");
    addSkill(cleanName);
  }

  function handleSkillSelect(value: string) {
    setError("");
    setSuccessMessage("");

    // "Other": show the manual input.
    if (value === OTHER_VALUE) {
      setSkillChoice(OTHER_VALUE);
      return;
    }

    const skill = skills.find((item) => String(item.id) === value);

    if (skill) addSkill(skill.name);

    // Reset so the dropdown is ready for the next skill.
    setSkillChoice("");
  }

  async function saveSkills() {
    setSaveAttempted(true);

    if (!categoryId) {
      setError("Please select your work category.");
      return;
    }

    if (isOtherCategory && categoryTextError) {
      setError(categoryTextError);
      return;
    }

    if (!subcategoryIsManual && !subcategoryId) {
      setError("Please select your subcategory.");
      return;
    }

    if (subcategoryIsManual && subcategoryTextError) {
      setError(subcategoryTextError);
      return;
    }

    if (selectedSkills.length === 0) {
      setError("Please add at least one skill.");
      return;
    }

    if (selectedSkills.length > MAX_SKILLS) {
      setError(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      const selectedSkillIds = selectedSkills
        .map(
          (selected) =>
            skills.find((skill) => sameName(skill.name, selected))?.id,
        )
        .filter((id): id is number => typeof id === "number");

      if (selectedSkillIds.length > 0) {
        await profileService.updateSkills({
          skills: selectedSkillIds,
        });
      }

      const updatedSkills: StoredSkills = {
        categoryId,
        categoryName,
        subcategoryId: subcategoryIsManual
          ? OTHER_VALUE
          : subcategoryId,
        subcategoryName,
        selectedSkills,
        isSubmitted: true,
      };

      localStorage.setItem(
        getStorageKey(),
        JSON.stringify(updatedSkills),
      );

      setSavedSkills(updatedSkills);
      setIsEditing(false);
      setSaveAttempted(false);

      setSuccessMessage(
        selectedSkillIds.length === selectedSkills.length
          ? "Skills saved successfully. Click Edit Skills when you want to update them."
          : "Skills saved successfully.",
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function startEditing() {
    setIsEditing(true);
    setError("");
    setSuccessMessage("");
  }

  function cancelEditing() {
    setCategoryId(savedSkills.categoryId);
    setCustomCategory(
      savedSkills.categoryId === OTHER_VALUE
        ? savedSkills.categoryName
        : "",
    );

    setSubcategoryId(savedSkills.subcategoryId);
    setCustomSubcategory(
      savedSkills.subcategoryId === OTHER_VALUE
        ? savedSkills.subcategoryName
        : "",
    );

    setSelectedSkills(savedSkills.selectedSkills);
    setSkillChoice("");
    setManualSkill("");
    setManualSkillError("");
    setManualSkillTouched(false);
    setCategoryTouched(false);
    setSubcategoryTouched(false);
    setSaveAttempted(false);
    setError("");
    setIsEditing(false);
  }

  // Names shown on the saved (read-only) card.
  const savedCategoryName =
    savedSkills.categoryName ||
    categories.find(
      (category) => String(category.id) === savedSkills.categoryId,
    )?.name ||
    "Saved category";

  const savedSubcategoryName =
    savedSkills.subcategoryName || "Not added yet";

  // ========================================
  // UI
  // ========================================

  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl space-y-3">
      <section className="rounded-ui-card bg-linear-to-r from-brand-dark to-brand-primary px-4 py-2.5 text-white shadow-ui-card sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded-xl bg-white/15 p-2.5">
              <Sparkles size={18} />
            </span>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-brand-light">
                Employee Profile
              </p>

              <h1 className="text-base font-semibold sm:text-page-title">
                My Skills
              </h1>

              <p className="mt-0.5 max-w-xl text-xs leading-5 text-brand-light sm:text-body">
                Add the skills you can perform to help show suitable job
                opportunities.
              </p>
            </div>
          </div>

          {!isEditing && savedSkills.isSubmitted && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-body font-semibold text-brand-hover transition hover:bg-brand-light"
            >
              <Pencil size={16} />
              Edit Skills
            </button>
          )}
        </div>
      </section>

      {!isEditing && savedSkills.isSubmitted ? (
        <section className="rounded-ui-card border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-body font-semibold text-status-success">
                Skills Profile Saved
              </p>

              <h2 className="mt-1 text-base font-semibold text-brand-dark">
                Your selected skills
              </h2>

              <p className="mt-2 text-body text-content-secondary">
                Click Edit Skills only when you need to make
                changes.
              </p>
            </div>

            <span className="rounded-xl bg-status-success-light p-2.5 text-status-success">
              <CheckCircle2 size={20} />
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-brand-light p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-primary">
                Work Category
              </p>

              <p className="mt-1 text-[14px] font-semibold text-brand-dark">
                {savedCategoryName}
              </p>
            </div>

            <div className="rounded-xl bg-brand-light p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-primary">
                Subcategory
              </p>

              <p className="mt-1 text-[14px] font-semibold text-brand-dark">
                {savedSubcategoryName}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-body font-semibold text-brand-dark">
              Skills (<NumericValue>{savedSkills.selectedSkills.length}</NumericValue>)
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {savedSkills.selectedSkills.map((skill) => (
                <span
                  key={skill}
                  className="max-w-full [overflow-wrap:anywhere] rounded-lg border border-brand-primary/20 bg-brand-light px-2.5 py-1.5 text-xs font-semibold text-brand-dark"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="rounded-ui-card border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
            <h2 className="text-section-title font-semibold text-brand-dark">
              1. Select Work Category
            </h2>

            <p className="mt-1 text-body text-content-secondary">
              Choose your category and subcategory. If yours is not
              in the list, choose Other and type it.
            </p>

            {loading ? (
              <div className="mt-3 flex items-center gap-2 text-body text-content-secondary">
                <Loader2 size={18} className="animate-spin" />
                Loading categories...
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {/* CATEGORY */}

                <div>
                  <label
                    htmlFor="skill-category"
                    className="mb-2 block text-body font-semibold text-content-secondary"
                  >
                    Work Category *
                  </label>

                  <select
                    id="skill-category"
                    value={categoryId}
                    onChange={(event) =>
                      handleCategoryChange(event.target.value)
                    }
                    aria-invalid={Boolean(categorySelectError)}
                    className={fieldClass(categorySelectError)}
                  >
                    <option value="">Select work category</option>

                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}

                    <option value={OTHER_VALUE}>
                      Other (not in list)
                    </option>
                  </select>

                  <FieldError message={categorySelectError} />

                  {isOtherCategory && (
                    <>
                      <input
                        value={customCategory}
                        onChange={(event) => {
                          setCustomCategory(
                            stripInvalidChars(event.target.value, "label"),
                          );
                          setError("");
                          setSuccessMessage("");
                        }}
                        onBlur={() => {
                          setCategoryTouched(true);
                          setCustomCategory((value) =>
                            normalizeSpaces(value),
                          );
                        }}
                        maxLength={MAX_CUSTOM_LENGTH}
                        placeholder="Type your work category"
                        aria-label="Your work category"
                        aria-invalid={Boolean(shownCategoryTextError)}
                        className={`${fieldClass(shownCategoryTextError)} mt-3`}
                      />

                      <FieldError
                        message={shownCategoryTextError}
                        length={customCategory.length}
                        max={MAX_CUSTOM_LENGTH}
                      />
                    </>
                  )}
                </div>

                {/* SUBCATEGORY */}

                <div>
                  <label
                    htmlFor="skill-subcategory"
                    className="mb-2 block text-body font-semibold text-content-secondary"
                  >
                    Subcategory *
                  </label>

                  {isOtherCategory ? (
                    <>
                      <input
                        id="skill-subcategory"
                        value={customSubcategory}
                        onChange={(event) => {
                          setCustomSubcategory(
                            stripInvalidChars(event.target.value, "label"),
                          );
                          setError("");
                          setSuccessMessage("");
                        }}
                        onBlur={() => {
                          setSubcategoryTouched(true);
                          setCustomSubcategory((value) =>
                            normalizeSpaces(value),
                          );
                        }}
                        maxLength={MAX_CUSTOM_LENGTH}
                        placeholder="Type your subcategory"
                        aria-invalid={Boolean(shownSubcategoryTextError)}
                        className={fieldClass(shownSubcategoryTextError)}
                      />

                      <FieldError
                        message={shownSubcategoryTextError}
                        length={customSubcategory.length}
                        max={MAX_CUSTOM_LENGTH}
                      />
                    </>
                  ) : (
                    <>
                      <div className="relative">
                        <select
                          id="skill-subcategory"
                          value={subcategoryId}
                          onChange={(event) =>
                            handleSubcategoryChange(
                              event.target.value,
                            )
                          }
                          disabled={
                            !categoryId || loadingSubcategories
                          }
                          aria-invalid={Boolean(subcategorySelectError)}
                          className={fieldClass(subcategorySelectError)}
                        >
                          <option value="">
                            {!categoryId
                              ? "Select category first"
                              : loadingSubcategories
                                ? "Loading subcategories..."
                                : subcategories.length === 0
                                  ? "None listed, choose Other"
                                  : "Select subcategory"}
                          </option>

                          {subcategories.map((subcategory) => (
                            <option
                              key={subcategory.id}
                              value={subcategory.id}
                            >
                              {subcategory.name}
                            </option>
                          ))}

                          {categoryId && !loadingSubcategories && (
                            <option value={OTHER_VALUE}>
                              Other (not in list)
                            </option>
                          )}
                        </select>

                        {loadingSubcategories && (
                          <Loader2
                            size={18}
                            className="absolute right-9 top-1/2 -translate-y-1/2 animate-spin text-brand-primary"
                            aria-label="Loading subcategories"
                          />
                        )}
                      </div>

                      <FieldError message={subcategorySelectError} />

                      {subcategoryId === OTHER_VALUE && (
                        <>
                          <input
                            value={customSubcategory}
                            onChange={(event) => {
                              setCustomSubcategory(
                                stripInvalidChars(event.target.value, "label"),
                              );
                              setError("");
                              setSuccessMessage("");
                            }}
                            onBlur={() => {
                              setSubcategoryTouched(true);
                              setCustomSubcategory((value) =>
                                normalizeSpaces(value),
                              );
                            }}
                            maxLength={MAX_CUSTOM_LENGTH}
                            placeholder="Type your subcategory"
                            aria-label="Your subcategory"
                            aria-invalid={Boolean(shownSubcategoryTextError)}
                            className={`${fieldClass(shownSubcategoryTextError)} mt-3`}
                          />

                          <FieldError
                            message={shownSubcategoryTextError}
                            length={customSubcategory.length}
                            max={MAX_CUSTOM_LENGTH}
                          />
                        </>
                      )}
                    </>
                  )}

                  {isOtherCategory && (
                    <p className="mt-2 text-xs text-content-secondary">
                      Since you entered your own category, type the
                      subcategory too.
                    </p>
                  )}
                </div>
              </div>
            )}

            {hasCategory && hasSubcategory && (
              <p className="mt-4 text-body font-medium text-brand-hover">
                Selected: {categoryName} &rsaquo; {subcategoryName}
              </p>
            )}
          </section>

          <section className="rounded-ui-card border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
            <h2 className="text-section-title font-semibold text-brand-dark">
              2. Select Your Skills
            </h2>

            <p className="mt-1 text-body text-content-secondary">
              Choose a skill from the list. If your skill is not listed,
              select Other and type it. You can add up to {MAX_SKILLS} skills.
            </p>

            <div className="mt-3">
              <label
                htmlFor="skill-select"
                className="mb-2 block text-body font-semibold text-content-secondary"
              >
                Skill
              </label>

              <select
                id="skill-select"
                value={skillChoice}
                onChange={(event) => handleSkillSelect(event.target.value)}
                disabled={!canAddSkills || loading || skillLimitReached}
                className={fieldClass()}
              >
                <option value="">
                  {skillLimitReached
                    ? `Maximum ${MAX_SKILLS} skills added`
                    : canAddSkills
                      ? "Select a skill"
                      : "Select category and subcategory first"}
                </option>

                {availableSkills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}

                <option value={OTHER_VALUE}>
                  Other (skill not found)
                </option>
              </select>
            </div>

            {skillChoice === OTHER_VALUE && canAddSkills && (
              <form
                onSubmit={addManualSkill}
                noValidate
                className="mt-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="min-w-0 flex-1">
                    <input
                      value={manualSkill}
                      onChange={(event) => {
                        setManualSkill(
                          stripInvalidChars(event.target.value, "skill"),
                        );
                        setManualSkillError("");
                      }}
                      onBlur={() => {
                        setManualSkillTouched(true);
                        setManualSkill((value) => normalizeSpaces(value));
                      }}
                      maxLength={MAX_SKILL_LENGTH}
                      autoFocus
                      placeholder="Type your skill, e.g. Solar panel installation"
                      aria-label="Your skill"
                      aria-invalid={Boolean(shownManualSkillError)}
                      className={fieldClass(shownManualSkillError)}
                    />

                    <FieldError
                      message={shownManualSkillError}
                      length={manualSkill.length}
                      max={MAX_SKILL_LENGTH}
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-ui-button bg-brand-primary px-3.5 py-2.5 text-body font-semibold text-white transition hover:bg-brand-hover"
                  >
                    <Plus size={18} />
                    Add Skill
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="rounded-ui-card border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-section-title font-semibold text-brand-dark">
                  Selected Skills
                </h2>

                <p className="mt-1 text-body text-content-secondary">
                  <NumericValue>{selectedSkills.length}</NumericValue>/
                  <NumericValue>{MAX_SKILLS}</NumericValue> skill
                  {selectedSkills.length === 1 ? "" : "s"} added.
                </p>
              </div>

              <span className="rounded-xl bg-brand-light p-2.5 text-brand-hover">
                <Wrench size={18} />
              </span>
            </div>

            {selectedSkills.length === 0 ? (
              <p
                className={`mt-3 rounded-xl p-3 text-body ${
                  saveAttempted
                    ? "bg-status-danger-light font-medium text-status-danger"
                    : "bg-surface-page text-content-secondary"
                }`}
              >
                You have not added any skills yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 max-w-full [overflow-wrap:anywhere] rounded-lg border border-brand-primary/20 bg-brand-light px-2.5 py-1.5 text-xs font-semibold text-brand-dark"
                  >
                    {skill}

                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-brand-primary transition hover:bg-status-danger-light hover:text-status-danger"
                    >
                      <Trash2 size={16} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row">
              {savedSkills.isSubmitted && (
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-ui-button border border-line-default px-3.5 py-2.5 text-body font-semibold text-content-secondary transition hover:bg-surface-muted disabled:opacity-60"
                >
                  <X size={18} />
                  Cancel Changes
                </button>
              )}

              <button
                type="button"
                onClick={saveSkills}
                data-first-use-guide="action:save-skills"
                data-first-use-title="Save your skills"
                data-first-use-description="Save your selected skills to help match your profile with relevant jobs."
                disabled={saving || loading}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-ui-button bg-brand-primary px-3.5 py-2.5 text-body font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-brand-primary/50"
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}

                {saving
                  ? "Saving..."
                  : savedSkills.isSubmitted
                    ? "Save Changes"
                    : "Save My Skills"}
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}