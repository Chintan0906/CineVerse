import { Check } from "lucide-react";
import { OTT_PROVIDERS } from "../../data/ottProviders";
import { LANGUAGE_OPTIONS, REGION_OPTIONS } from "../../hooks/usePreferences";

const LOGO_BASE = "https://image.tmdb.org/t/p/w92";

function toggle(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function RegionPicker({ value, onChange, id = "cvf-region" }) {
  return (
    <label className="cvf-label" htmlFor={id}>
      Country
      <select id={id} className="cvf-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {REGION_OPTIONS.map((r) => (
          <option key={r.code} value={r.code}>
            {r.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LanguagePicker({ value = [], onChange }) {
  return (
    <div className="cvf-row" role="group" aria-label="Preferred languages">
      {LANGUAGE_OPTIONS.map((lang) => {
        const on = value.includes(lang.code);
        return (
          <button
            key={lang.code}
            type="button"
            className="cvf-chip"
            aria-pressed={on}
            onClick={() => onChange(toggle(value, lang.code))}
          >
            {on && <Check size={13} />}
            {lang.label}
          </button>
        );
      })}
    </div>
  );
}

export function ServicePicker({ value = [], onChange }) {
  return (
    <div className="cvf-row" role="group" aria-label="Streaming services you have">
      {OTT_PROVIDERS.map((provider) => {
        const on = value.includes(provider.providerId);
        return (
          <button
            key={provider.slug}
            type="button"
            className="cvf-chip"
            aria-pressed={on}
            onClick={() => onChange(toggle(value, provider.providerId))}
            style={{ paddingLeft: 6 }}
          >
            <img
              src={`${LOGO_BASE}${provider.logoPath}`}
              alt=""
              width="22"
              height="22"
              style={{ borderRadius: 6 }}
              loading="lazy"
            />
            {provider.name}
            {on && <Check size={13} />}
          </button>
        );
      })}
    </div>
  );
}
