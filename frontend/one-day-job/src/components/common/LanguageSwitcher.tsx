
import { useTranslation } from "react-i18next";
import { Globe2 } from "lucide-react";

interface LanguageSwitcherProps {
  compact?: boolean;
}

export default function LanguageSwitcher({
  compact = false,
}: LanguageSwitcherProps) {
  const { i18n } = useTranslation();

  return (
    <div className="flex items-center gap-2">
      <Globe2 size={17} className="text-blue-600" />

      <select
        aria-label="Select website language"
        value={i18n.resolvedLanguage || "en"}
        onChange={(event) => {
          void i18n.changeLanguage(event.target.value);
        }}
        className={`rounded-lg border border-blue-100 bg-white text-[#10264b] outline-none focus:border-blue-500 ${
          compact
            ? "max-w-[105px] px-2 py-1 text-xs"
            : "px-3 py-2 text-sm"
        }`}
      >
        <option value="en">English</option>
        <option value="mr">मराठी</option>
        <option value="hi">हिन्दी</option>
      </select>
    </div>
  );
}
