import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Baby, Cloud, CloudOff, LogOut, Monitor, Moon, Plus, Sun, Trash2, UserRound } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import GoogleSignInButton from "../components/common/GoogleSignInButton";
import { LanguagePicker, RegionPicker, ServicePicker } from "../components/common/PreferencePickers";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useSyncStatus } from "../hooks/useCloudSync";
import { DEFAULT_PROFILE_ID, PROFILE_COLORS, usePreferences } from "../hooks/usePreferences";
import { notificationPermission, requestNotificationPermission } from "../utils/reminders";
import { getTvSetting, setTvSetting } from "../tv/tvMode";

function ProfileEditor({ profile, isActive, onSwitch, onUpdate, onRemove }) {
  const [name, setName] = useState(profile.name);
  return (
    <div className="cvf-card" style={{ display: "grid", gap: 12, padding: 16 }}>
      <div className="cvf-row" style={{ justifyContent: "space-between" }}>
        <div className="cvf-row">
          <span className="cvf-avatar" style={{ background: profile.color, width: 40, height: 40, fontSize: 16 }}>
            {profile.name.charAt(0).toUpperCase()}
          </span>
          <input
            className="cvf-input"
            style={{ width: 160 }}
            value={name}
            maxLength={24}
            aria-label="Profile name"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== profile.name && onUpdate({ name })}
          />
        </div>
        {isActive ? (
          <span className="cvf-badge cvf-badge-accent">Active</span>
        ) : (
          <button type="button" className="cvf-btn cvf-btn-sm" onClick={onSwitch}>
            Switch
          </button>
        )}
      </div>
      <div className="cvf-row" role="group" aria-label="Profile colour">
        {PROFILE_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Colour ${color}`}
            aria-pressed={profile.color === color}
            onClick={() => onUpdate({ color })}
            style={{
              width: 24,
              height: 24,
              borderRadius: 8,
              background: color,
              border: profile.color === color ? "2px solid #fff" : "2px solid transparent",
              cursor: "pointer",
            }}
          />
        ))}
      </div>
      <div className="cvf-row" style={{ justifyContent: "space-between" }}>
        <label className="cvf-row" style={{ gap: 8, fontSize: 14, cursor: "pointer" }}>
          <input type="checkbox" checked={profile.kids} onChange={(e) => onUpdate({ kids: e.target.checked })} />
          <Baby size={15} /> Kids profile (U / PG titles only)
        </label>
        {profile.id !== DEFAULT_PROFILE_ID && (
          <button type="button" className="cvf-btn cvf-btn-sm cvf-btn-ghost" onClick={onRemove}>
            <Trash2 size={14} /> Delete
          </button>
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, logout } = useAuth();
  const sync = useSyncStatus();
  const { preferences, setPreferences, profiles, activeProfile, switchProfile, addProfile, updateProfile, removeProfile } =
    usePreferences();
  const [permission, setPermission] = useState(notificationPermission);

  const themeOptions = [
    { id: "dark", label: "Dark", icon: Moon },
    { id: "light", label: "Light", icon: Sun },
    { id: "system", label: "Match device", icon: Monitor },
  ];
  const motionOptions = [
    { id: "system", label: "Match device" },
    { id: "reduce", label: "Reduce motion" },
    { id: "full", label: "Full animations" },
  ];

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container" style={{ maxWidth: 920 }}>
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">Settings</span>
            <h1 className="cvf-title">Profiles & preferences</h1>
            <p className="cvf-sub">Everything here works without an account and is saved in this browser.</p>
          </div>
        </header>

        <section className="cvf-section" aria-labelledby="set-profiles">
          <h2 id="set-profiles" className="cvf-section-title">Who's watching</h2>
          <p className="cvf-sub" style={{ marginTop: -6, marginBottom: 14 }}>
            Each profile has its own lists, history, ratings and recommendations. Up to 5 profiles.
          </p>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {profiles.map((profile) => (
              <ProfileEditor
                key={profile.id}
                profile={profile}
                isActive={profile.id === activeProfile.id}
                onSwitch={() => {
                  switchProfile(profile.id);
                  showToast(`Switched to ${profile.name}`);
                }}
                onUpdate={(patch) => updateProfile(profile.id, patch)}
                onRemove={() => {
                  if (window.confirm(`Delete "${profile.name}" and its lists, history and ratings on this device?`)) {
                    removeProfile(profile.id);
                    showToast(`Deleted ${profile.name}`, { type: "info" });
                  }
                }}
              />
            ))}
          </div>
          <div className="cvf-row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="cvf-btn"
              disabled={profiles.length >= 5}
              onClick={() => {
                const created = addProfile({ name: `Profile ${profiles.length + 1}` });
                if (created) showToast(`Added ${created.name}`);
              }}
            >
              <Plus size={15} /> Add profile
            </button>
            <button
              type="button"
              className="cvf-btn"
              disabled={profiles.length >= 5}
              onClick={() => {
                const created = addProfile({ name: "Kids", kids: true, color: "#f59e0b" });
                if (created) showToast("Added a Kids profile");
              }}
            >
              <Baby size={15} /> Add kids profile
            </button>
          </div>
        </section>

        <section className="cvf-section" aria-labelledby="set-taste">
          <h2 id="set-taste" className="cvf-section-title">Region, languages & services</h2>
          <div className="cvf-card" style={{ display: "grid", gap: 20 }}>
            <div style={{ maxWidth: 320 }}>
              <RegionPicker value={preferences.region} onChange={(region) => setPreferences({ region })} />
            </div>
            <div className="cvf-label">
              Languages
              <LanguagePicker value={preferences.languages} onChange={(languages) => setPreferences({ languages })} />
            </div>
            <div className="cvf-label">
              My streaming services
              <ServicePicker value={preferences.services} onChange={(services) => setPreferences({ services })} />
            </div>
          </div>
        </section>

        <section className="cvf-section" aria-labelledby="set-display">
          <h2 id="set-display" className="cvf-section-title">Display & accessibility</h2>
          <div className="cvf-card" style={{ display: "grid", gap: 18 }}>
            <div className="cvf-label">
              Theme
              <div className="cvf-row" role="radiogroup" aria-label="Theme">
                {themeOptions.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={preferences.theme === id}
                    className={`cvf-chip ${preferences.theme === id ? "active" : ""}`}
                    onClick={() => setPreferences({ theme: id })}
                  >
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="cvf-label">
              Motion
              <div className="cvf-row" role="radiogroup" aria-label="Motion">
                {motionOptions.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={preferences.motion === id}
                    className={`cvf-chip ${preferences.motion === id ? "active" : ""}`}
                    onClick={() => setPreferences({ motion: id })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="cvf-label">
              TV mode
              <div className="cvf-row" role="radiogroup" aria-label="TV mode">
                {[
                  { id: "auto", label: "Detect automatically" },
                  { id: "on", label: "On" },
                  { id: "off", label: "Off" },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={getTvSetting() === id}
                    className={`cvf-chip ${getTvSetting() === id ? "active" : ""}`}
                    onClick={() => {
                      setTvSetting(id);
                      // Reload without any ?tv= override so the new choice applies
                      window.location.assign("/settings");
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="cvf-label">
              Release reminders
              <div className="cvf-row">
                {permission === "granted" && <span style={{ color: "var(--cvf-text)", textTransform: "none" }}>Notifications are on.</span>}
                {permission === "denied" && (
                  <span style={{ color: "var(--cvf-text)", textTransform: "none" }}>
                    Notifications are blocked in your browser settings. Reminders will show inside CineVerse instead.
                  </span>
                )}
                {permission === "unsupported" && (
                  <span style={{ color: "var(--cvf-text)", textTransform: "none" }}>This browser doesn't support notifications.</span>
                )}
                {permission === "default" && (
                  <button
                    type="button"
                    className="cvf-btn cvf-btn-sm"
                    onClick={async () => setPermission(await requestNotificationPermission())}
                  >
                    Allow notifications
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="cvf-section" aria-labelledby="set-account">
          <h2 id="set-account" className="cvf-section-title">Account & sync (optional)</h2>
          <div className="cvf-card" style={{ display: "grid", gap: 14 }}>
            {user ? (
              <>
                <div className="cvf-row" style={{ justifyContent: "space-between" }}>
                  <div className="cvf-row">
                    <UserRound size={18} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{user.name}</div>
                      <div className="cvf-poster-meta">{user.email}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cvf-btn cvf-btn-sm"
                    onClick={() => logout().then(() => showToast("Signed out", { type: "info" }))}
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
                <div className="cvf-row" style={{ color: "var(--cvf-muted)", fontSize: 14 }}>
                  {sync.state === "error" ? <CloudOff size={16} /> : <Cloud size={16} />}
                  {sync.state === "syncing" && "Syncing…"}
                  {sync.state === "synced" && `Synced ${new Date(sync.lastSyncedAt).toLocaleTimeString()}`}
                  {sync.state === "error" && `Sync failed: ${sync.error}`}
                  {sync.state === "local" && "Not synced yet"}
                </div>
              </>
            ) : (
              <>
                <p className="cvf-sub" style={{ marginTop: 0 }}>
                  You don't need an account. Sign in only if you want your profiles, lists, history and ratings on every
                  device.
                </p>
                <div className="cvf-row">
                  <button type="button" className="cvf-btn cvf-btn-primary" onClick={() => navigate("/login")}>
                    Sign in
                  </button>
                  <Link to="/register" className="cvf-btn">
                    Create account
                  </Link>
                </div>
                <div style={{ maxWidth: 360 }}>
                  <GoogleSignInButton onSuccess={() => showToast("Signed in. Syncing your library…")} />
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
