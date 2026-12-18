import { useEffect, useState } from "react";
import { Bookmark, Check, Film, FolderPlus, Plus, X } from "lucide-react";
import { useLibrary } from "../../hooks/useLibrary";
import { useToast } from "../../context/ToastContext";
import { LIST_ACCENT_PRESETS } from "../../data/curatedPlaylists";

const OPEN_PICKER_EVENT = "cineverse:open-list-picker";

export function openListPicker(media) {
  if (!media || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_PICKER_EVENT, { detail: { media } }));
}

function WatchlistPickerModal() {
  const [targetMedia, setTargetMedia] = useState(null);
  const [newListName, setNewListName] = useState("");
  const [selectedAccent, setSelectedAccent] = useState(LIST_ACCENT_PRESETS[0].color);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const { lists, toggleItemInList, createList } = useLibrary();
  const { showToast } = useToast();

  useEffect(() => {
    const handleOpen = (event) => {
      const media = event?.detail?.media;
      if (!media) return;
      setTargetMedia(media);
      setNewListName("");
      setShowCreateForm(false);
    };

    window.addEventListener(OPEN_PICKER_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_PICKER_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    if (!targetMedia) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setTargetMedia(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [targetMedia]);

  if (!targetMedia) return null;

  const targetId = String(targetMedia.tmdbId || targetMedia.id || "");
  const isTv = Boolean(targetMedia.mediaType === "tv" || targetMedia.isTV);

  const handleToggleFolder = (list) => {
    const added = toggleItemInList(list.id, targetMedia);
    showToast(
      added
        ? `Saved "${targetMedia.title || "Title"}" to ${list.name}`
        : `Removed "${targetMedia.title || "Title"}" from ${list.name}`,
      { type: added ? "success" : "info" }
    );
  };

  const handleCreateAndSave = (event) => {
    event.preventDefault();
    const clean = newListName.trim();
    if (!clean) return;
    const created = createList({
      name: clean,
      accent: selectedAccent,
      initialItem: targetMedia,
    });
    if (created) {
      showToast(`Created "${created.name}" & added "${targetMedia.title || "Title"}"`, {
        type: "success",
      });
      setNewListName("");
      setShowCreateForm(false);
    }
  };

  return (
    <div
      className="cv-list-picker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Save ${targetMedia.title || "title"} to watchlist folder`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setTargetMedia(null);
      }}
    >
      <div className="cv-list-picker-modal">
        <div className="cv-list-picker-header">
          <div className="cv-list-picker-media">
            {targetMedia.poster ? (
              <img
                src={targetMedia.poster}
                alt={targetMedia.title || "Poster"}
                className="cv-list-picker-thumb"
              />
            ) : (
              <div className="cv-list-picker-thumb fallback">
                <Film size={18} />
              </div>
            )}
            <div className="cv-list-picker-title-group">
              <span className="cv-list-picker-eyebrow">Save to List</span>
              <h3>{targetMedia.title || targetMedia.name}</h3>
              <p>
                {targetMedia.year ? `${targetMedia.year} · ` : ""}
                {isTv ? "TV Series" : "Movie"}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="cv-list-picker-close"
            onClick={() => setTargetMedia(null)}
            aria-label="Close list picker"
          >
            <X size={18} />
          </button>
        </div>

        <div className="cv-list-picker-folders" role="list">
          {lists.map((list) => {
            const count = (list.items || []).length;
            const isMember = (list.items || []).some(
              (item) => String(item.tmdbId || item.id) === targetId
            );
            return (
              <button
                key={list.id}
                type="button"
                role="listitem"
                aria-pressed={isMember}
                className={`cv-list-picker-row ${isMember ? "is-selected" : ""}`}
                onClick={() => handleToggleFolder(list)}
              >
                <span
                  className="cv-list-picker-dot"
                  style={{ backgroundColor: list.accent || "#75e3cd" }}
                  aria-hidden="true"
                />
                <span className="cv-list-picker-name-col">
                  <span className="cv-list-picker-name">{list.name}</span>
                  <span className="cv-list-picker-count">
                    {count} {count === 1 ? "title" : "titles"}
                  </span>
                </span>
                <span className={`cv-list-picker-check ${isMember ? "checked" : ""}`}>
                  {isMember ? <Check size={14} strokeWidth={2.8} /> : <Plus size={14} />}
                </span>
              </button>
            );
          })}
        </div>

        {showCreateForm ? (
          <form className="cv-list-picker-create-form" onSubmit={handleCreateAndSave}>
            <input
              type="text"
              className="cv-list-picker-input"
              placeholder="e.g. Weekend Sci-Fi, Date Night..."
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              maxLength={40}
              autoFocus
            />
            <div className="cv-list-picker-accents">
              {LIST_ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`cv-accent-swatch ${selectedAccent === preset.color ? "active" : ""}`}
                  style={{ backgroundColor: preset.color }}
                  onClick={() => setSelectedAccent(preset.color)}
                  aria-label={`Select ${preset.label} color`}
                  title={preset.label}
                />
              ))}
            </div>
            <div className="cv-list-picker-create-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={!newListName.trim()}
              >
                <FolderPlus size={15} />
                <span>Create &amp; Save</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="cv-list-picker-footer">
            <button
              type="button"
              className="cv-list-picker-new-btn"
              onClick={() => setShowCreateForm(true)}
            >
              <FolderPlus size={15} />
              <span>Create New List</span>
            </button>
            <button
              type="button"
              className="btn-primary cv-list-picker-done-btn"
              onClick={() => setTargetMedia(null)}
            >
              <Bookmark size={14} />
              <span>Done</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default WatchlistPickerModal;
