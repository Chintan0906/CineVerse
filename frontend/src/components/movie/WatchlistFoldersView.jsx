import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bookmark,
  Check,
  ChevronRight,
  Edit3,
  FolderOpen,
  FolderPlus,
  Layers,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import MovieCard from "./MovieCard";
import { useToast } from "../../context/ToastContext";
import { CURATED_PLAYLISTS, LIST_ACCENT_PRESETS } from "../../data/curatedPlaylists";
import { buildShareUrl, shareLink } from "../../utils/shareCodec";

function WatchlistFoldersView({
  lists = [],
  watchlist = [],
  onSelectMovie,
  onPlayMovie,
  onToggleWatchlist,
  onToggleItemInList,
  onCreateList,
  onRenameList,
  onDeleteList,
  onBrowseHome,
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [selectedFolderId, setSelectedFolderId] = useState("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListDesc, setNewListDesc] = useState("");
  const [newListAccent, setNewListAccent] = useState(LIST_ACCENT_PRESETS[0].color);
  const [editingFolderId, setEditingFolderId] = useState(null);
  const [editNameValue, setEditNameValue] = useState("");

  const activeFolder = useMemo(
    () => (selectedFolderId === "all" ? null : lists.find((l) => l.id === selectedFolderId) || null),
    [lists, selectedFolderId]
  );

  const displayedMovies = useMemo(() => {
    if (!activeFolder) return watchlist;
    return Array.isArray(activeFolder.items) ? activeFolder.items : [];
  }, [activeFolder, watchlist]);

  const savedSet = useMemo(
    () => new Set(watchlist.map((m) => String(m.tmdbId || m.id || ""))),
    [watchlist]
  );

  const matchingCurated = useMemo(() => {
    if (!activeFolder) return null;
    const lowerName = activeFolder.name.toLowerCase();
    return (
      CURATED_PLAYLISTS.find(
        (p) =>
          p.slug === activeFolder.id ||
          p.name.toLowerCase().includes(lowerName) ||
          p.shortName.toLowerCase() === lowerName
      ) || null
    );
  }, [activeFolder]);

  const handleCreateSubmit = (event) => {
    event.preventDefault();
    const clean = newListName.trim();
    if (!clean) return;
    const created = onCreateList?.({
      name: clean,
      description: newListDesc.trim(),
      accent: newListAccent,
    });
    if (created) {
      showToast(`Created list "${created.name}"`, { type: "success" });
      setSelectedFolderId(created.id);
      setNewListName("");
      setNewListDesc("");
      setShowCreateForm(false);
    }
  };

  const handleRenameSave = (folderId) => {
    const clean = editNameValue.trim();
    if (clean) {
      onRenameList?.(folderId, { name: clean });
      showToast(`Renamed list to "${clean}"`, { type: "success" });
    }
    setEditingFolderId(null);
    setEditNameValue("");
  };

  const handleDeleteFolder = (folder) => {
    if (!folder || folder.isSystem) return;
    onDeleteList?.(folder.id);
    if (selectedFolderId === folder.id) {
      setSelectedFolderId("all");
    }
    showToast(`Deleted list "${folder.name}"`, { type: "info" });
  };

  const handleShareList = async () => {
    const list = activeFolder
      ? { name: activeFolder.name, description: activeFolder.description || "", items: displayedMovies }
      : { name: "My CineVerse Watchlist", description: "", items: watchlist };
    if (!list.items.length) return;
    const result = await shareLink({
      title: list.name,
      text: "My CineVerse list: " + list.name,
      url: buildShareUrl(list),
    });
    if (result === "copied") showToast("Link copied", { type: "success" });
    else if (result === "shared") showToast("Shared", { type: "success" });
    else showToast("Couldn't share", { type: "info" });
  };

  return (
    <section className="watchlist-folders-hub" aria-label="Watchlist folders and custom lists">
      {/* HEADER BAR */}
      <div className="wl-hub-header">
        <div>
          <span className="wl-hub-eyebrow">
            <Layers size={13} aria-hidden="true" />
            PERSONAL FOLDERS &amp; CUSTOM LISTS
          </span>
          <h3 className="wl-hub-title">
            {activeFolder ? activeFolder.name : "All Saved Titles"}
            <span className="wl-hub-count-pill">
              {displayedMovies.length} {displayedMovies.length === 1 ? "title" : "titles"}
            </span>
          </h3>
          {activeFolder?.description && (
            <p className="wl-hub-subtitle">{activeFolder.description}</p>
          )}
        </div>

        <div className="wl-hub-actions">
          <button
            type="button"
            className="btn-secondary wl-action-btn"
            onClick={handleShareList}
            disabled={displayedMovies.length === 0}
            aria-label={`Share ${activeFolder ? activeFolder.name : "All Saved"} list`}
            title={displayedMovies.length === 0 ? "Add titles to this list to share it" : "Share this list"}
          >
            <Share2 size={14} aria-hidden="true" />
            <span>Share</span>
          </button>
          {activeFolder && !activeFolder.isSystem && (
            <>
              <button
                type="button"
                className="btn-secondary wl-action-btn"
                onClick={() => {
                  setEditingFolderId(activeFolder.id);
                  setEditNameValue(activeFolder.name);
                }}
              >
                <Edit3 size={14} />
                <span>Rename</span>
              </button>
              <button
                type="button"
                className="btn-secondary wl-action-btn danger"
                onClick={() => handleDeleteFolder(activeFolder)}
              >
                <Trash2 size={14} />
                <span>Delete List</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="btn-primary wl-new-list-btn"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? <X size={15} /> : <FolderPlus size={15} />}
            <span>{showCreateForm ? "Close" : "Create New List"}</span>
          </button>
        </div>
      </div>

      {/* INLINE RENAME FORM */}
      {editingFolderId && activeFolder && editingFolderId === activeFolder.id && (
        <form
          className="wl-inline-rename-bar"
          onSubmit={(e) => {
            e.preventDefault();
            handleRenameSave(activeFolder.id);
          }}
        >
          <input
            type="text"
            className="wl-form-input"
            value={editNameValue}
            onChange={(e) => setEditNameValue(e.target.value)}
            maxLength={40}
            aria-label="New folder name"
            autoFocus
          />
          <button type="submit" className="btn-primary">
            <Check size={14} />
            <span>Save Name</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setEditingFolderId(null)}
          >
            Cancel
          </button>
        </form>
      )}

      {/* CREATE NEW CUSTOM LIST FORM */}
      {showCreateForm && (
        <form className="wl-create-panel" onSubmit={handleCreateSubmit}>
          <div className="wl-create-panel-grid">
            <label className="wl-form-field">
              <span>List Name</span>
              <input
                type="text"
                className="wl-form-input"
                placeholder="e.g. Sci-Fi Marathon, Late Night, K-Drama..."
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                maxLength={40}
                autoFocus
              />
            </label>
            <label className="wl-form-field">
              <span>Description (optional)</span>
              <input
                type="text"
                className="wl-form-input"
                placeholder="Short note about what goes in this list"
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
                maxLength={80}
              />
            </label>
          </div>

          <div className="wl-create-quick-row">
            <span className="wl-quick-label">Quick ideas:</span>
            {["Sci-Fi Marathon", "Date Night", "90s Classics", "Comfort Shows"].map((idea) => (
              <button
                key={idea}
                type="button"
                className="wl-quick-chip"
                onClick={() => setNewListName(idea)}
              >
                + {idea}
              </button>
            ))}
          </div>

          <div className="wl-create-bottom-row">
            <div className="wl-accent-row">
              <span className="wl-quick-label">Accent:</span>
              {LIST_ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`cv-accent-swatch ${newListAccent === preset.color ? "active" : ""}`}
                  style={{ backgroundColor: preset.color }}
                  onClick={() => setNewListAccent(preset.color)}
                  aria-label={`Select ${preset.label} color`}
                  title={preset.label}
                />
              ))}
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={!newListName.trim()}
            >
              <Plus size={15} />
              <span>Create List</span>
            </button>
          </div>
        </form>
      )}

      {/* FOLDER SELECTOR CARDS */}
      <div className="wl-folders-strip" role="tablist" aria-label="Watchlist folders">
        <button
          type="button"
          role="tab"
          aria-selected={selectedFolderId === "all"}
          className={`wl-folder-tab ${selectedFolderId === "all" ? "active" : ""}`}
          onClick={() => setSelectedFolderId("all")}
        >
          <span className="wl-folder-dot" style={{ backgroundColor: "#ffffff" }} aria-hidden="true" />
          <span className="wl-folder-tab-name">All Saved</span>
          <span className="wl-folder-tab-count">{watchlist.length}</span>
        </button>

        {lists.map((folder) => {
          const isSelected = selectedFolderId === folder.id;
          const count = (folder.items || []).length;
          return (
            <button
              key={folder.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`wl-folder-tab ${isSelected ? "active" : ""}`}
              style={{ "--folder-accent": folder.accent || "#75e3cd" }}
              onClick={() => setSelectedFolderId(folder.id)}
            >
              <span
                className="wl-folder-dot"
                style={{ backgroundColor: folder.accent || "#75e3cd" }}
                aria-hidden="true"
              />
              <span className="wl-folder-tab-name">{folder.name}</span>
              <span className="wl-folder-tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      {/* SAVED ITEMS GRID OR EMPTY STATE */}
      {displayedMovies.length > 0 ? (
        <div className="wl-items-grid">
          {displayedMovies.map((movie, idx) => {
            const idStr = String(movie.tmdbId || movie.id || "");
            return (
              <MovieCard
                key={`${selectedFolderId}-${idStr}`}
                movie={movie}
                prioritizeImage={idx < 14}
                onSelect={onSelectMovie}
                onPlay={onPlayMovie}
                isSaved={savedSet.has(idStr)}
                onToggleWatchlist={onToggleWatchlist}
                onRemoveFromList={
                  activeFolder
                    ? (m) => {
                        onToggleItemInList?.(activeFolder.id, m);
                        showToast(`Removed "${m.title}" from ${activeFolder.name}`, {
                          type: "info",
                          onUndo: () => onToggleItemInList?.(activeFolder.id, m),
                        });
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      ) : (
        <div className="empty-state wl-empty-state">
          <FolderOpen size={34} />
          <div>
            <h3>
              {activeFolder ? `"${activeFolder.name}" has no titles yet` : "Your watchlist folders are empty"}
            </h3>
            <p>
              {activeFolder
                ? `Click the + button on any movie, series, or anime card and choose "${activeFolder.name}".`
                : "Click the + button on any movie or show to save it into Watch Later, Weekend Watch, Marvel, Anime Queue, or your own custom list."}
            </p>
          </div>

          <div className="wl-empty-actions">
            {matchingCurated && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate(`/playlist/${matchingCurated.slug}`)}
              >
                <Sparkles size={15} />
                <span>Explore {matchingCurated.name} Playlist</span>
                <ChevronRight size={16} />
              </button>
            )}
            <button
              type="button"
              className={matchingCurated ? "btn-secondary" : "btn-primary"}
              onClick={onBrowseHome}
            >
              <Bookmark size={15} />
              <span>Browse Catalogue</span>
            </button>
          </div>
        </div>
      )}

      {/* PRE-BUILT CURATED PLAYLISTS SECTION */}
      <div className="wl-curated-block">
        <div className="movie-section-header">
          <div className="movie-section-heading">
            <div>
              <h2 className="movie-section-title">Curated Playlists &amp; Collections</h2>
              <p className="movie-section-subtitle">
                Explore ready-made Marvel, DC, Horror, Anime, Studio Ghibli &amp; mood playlists and save them to your lists
              </p>
            </div>
            <span className="movie-section-count">{CURATED_PLAYLISTS.length} playlists</span>
          </div>
        </div>

        <div className="curated-playlists-grid">
          {CURATED_PLAYLISTS.map((pl) => (
            <button
              key={pl.slug}
              type="button"
              className="curated-playlist-card"
              style={{ "--playlist-accent": pl.accent }}
              onClick={() => navigate(`/playlist/${pl.slug}`)}
              aria-label={`Open ${pl.name} playlist`}
            >
              <div className="curated-playlist-badge" aria-hidden="true">
                <span>{pl.badge}</span>
              </div>
              <div className="curated-playlist-meta">
                <div className="curated-playlist-title-row">
                  <span className="curated-playlist-name">{pl.name}</span>
                  <span className="curated-playlist-cat">{pl.category}</span>
                </div>
                <span className="curated-playlist-tagline">{pl.tagline}</span>
              </div>
              <ChevronRight size={18} className="curated-playlist-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default WatchlistFoldersView;
