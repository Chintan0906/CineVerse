import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, MonitorPlay } from "lucide-react";
import { tmdbImage } from "../../services/tmdbClient";
import { usePreferences, REGION_OPTIONS } from "../../hooks/usePreferences";
import { OTT_PROVIDERS } from "../../data/ottProviders";
import { useWatchProviders } from "./useDetailsData";
import "../../styles/feature-details.css";

const GROUPS = [
  { id: "stream", label: "Stream", keys: ["flatrate"] },
  { id: "free", label: "Free", keys: ["free", "ads"] },
  { id: "rent", label: "Rent", keys: ["rent"] },
  { id: "buy", label: "Buy", keys: ["buy"] },
];

function findOtt(providerId) {
  const pid = Number(providerId);
  return OTT_PROVIDERS.find(
    (ott) => Number(ott.providerId) === pid || (ott.matchProviderIds || []).map(Number).includes(pid)
  );
}

function ProviderTile({ provider, owned }) {
  const ott = findOtt(provider.provider_id);
  const logo = provider.logo_path ? tmdbImage(provider.logo_path, "w92") : "";
  const body = (
    <>
      {logo ? (
        <img className="cvf-provider-logo" src={logo} alt="" loading="lazy" width="48" height="48" />
      ) : (
        <span className="cvf-provider-logo cvfd-provider-fallback" aria-hidden="true">
          {String(provider.provider_name || "?").charAt(0)}
        </span>
      )}
      <span className="cvfd-provider-name">{provider.provider_name}</span>
      {owned && <span className="cvf-badge cvf-badge-accent cvfd-owned-badge">You have this</span>}
    </>
  );
  const className = `cvfd-provider${owned ? " is-owned" : ""}`;
  if (ott) {
    return (
      <li>
        <Link className={`${className} is-link`} to={`/ott/${ott.slug}`} title={`Browse ${ott.name} on CineVerse`}>
          {body}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <div className={className}>{body}</div>
    </li>
  );
}

/** "Where to watch" card backed by TMDB watch providers (JustWatch data). */
export default function WhereToWatch({ type, id, title }) {
  const { preferences } = usePreferences();
  const [regionOverride, setRegionOverride] = useState("");
  const region = regionOverride || preferences?.region || "US";
  const { data, error, loading } = useWatchProviders(type, id);

  const ownedIds = useMemo(
    () => new Set((preferences?.services || []).map((value) => Number(value))),
    [preferences?.services]
  );

  const regionData = data?.results?.[region] || null;
  const regionLabel = REGION_OPTIONS.find((r) => r.code === region)?.label || region;

  const groups = useMemo(() => {
    if (!regionData) return [];
    return GROUPS.map((group) => {
      const seen = new Set();
      const providers = [];
      for (const key of group.keys) {
        for (const provider of regionData[key] || []) {
          if (!provider || seen.has(provider.provider_id)) continue;
          seen.add(provider.provider_id);
          providers.push(provider);
        }
      }
      providers.sort((a, b) => {
        const ownedDiff = Number(ownedIds.has(Number(b.provider_id))) - Number(ownedIds.has(Number(a.provider_id)));
        if (ownedDiff) return ownedDiff;
        return (Number(a.display_priority) || 999) - (Number(b.display_priority) || 999);
      });
      return { ...group, providers };
    }).filter((group) => group.providers.length > 0);
  }, [regionData, ownedIds]);

  const selectId = `cvfd-region-${type}-${id}`;

  return (
    <section className="cvf-card cvfd-card cvfd-where" aria-labelledby={`${selectId}-title`} data-reveal="section">
      <div className="cvfd-card-head">
        <div>
          <span className="cvf-eyebrow">
            <MonitorPlay size={13} aria-hidden="true" />
            Where to watch
          </span>
          <h2 id={`${selectId}-title`} className="cvf-section-title cvfd-title">
            Watch {title ? `“${title}”` : "this title"} in {regionLabel}
          </h2>
        </div>
        <label className="cvfd-region-picker" htmlFor={selectId}>
          <span className="cvf-visually-hidden">Country</span>
          <select
            id={selectId}
            className="cvf-select cvfd-region-select"
            value={region}
            onChange={(event) => setRegionOverride(event.target.value)}
          >
            {!REGION_OPTIONS.some((r) => r.code === region) && <option value={region}>{region}</option>}
            {REGION_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="cvfd-provider-skeletons" aria-busy="true" aria-label="Loading streaming options">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className="cvf-skeleton cvfd-provider-skeleton" />
          ))}
        </div>
      ) : error ? (
        <p className="cvfd-muted">Streaming information isn&apos;t available right now.</p>
      ) : groups.length === 0 ? (
        <p className="cvfd-muted">Not streaming in {regionLabel} right now.</p>
      ) : (
        <div className="cvfd-provider-groups">
          {groups.map((group) => (
            <div key={group.id} className="cvfd-provider-group">
              <h3 className="cvfd-group-label">{group.label}</h3>
              <ul className="cvfd-provider-list">
                {group.providers.map((provider) => (
                  <ProviderTile
                    key={provider.provider_id}
                    provider={provider}
                    owned={ownedIds.has(Number(provider.provider_id))}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="cvfd-where-foot">
        {regionData?.link && (
          <a className="cvf-btn cvf-btn-sm cvf-btn-ghost" href={regionData.link} target="_blank" rel="noopener noreferrer">
            See all options
            <ExternalLink size={13} aria-hidden="true" />
            <span className="cvf-visually-hidden">(opens in a new tab)</span>
          </a>
        )}
        <span className="cvfd-attribution">
          Data from{" "}
          <a href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer">
            JustWatch
          </a>
        </span>
      </div>
    </section>
  );
}
