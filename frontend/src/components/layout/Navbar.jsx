import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search,
  Bookmark,
  Menu,
  X,
  Home,
  Compass,
  Sparkles,
  History,
  ChevronDown,
  LogOut,
  User,
  Clapperboard,
  Film,
  Tv,
  Heart,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Navbar.css";

function Navbar({ onSearch, onWatchlist, onHistory, onHome, onDiscover, onTrending }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeLink, setActiveLink] = useState(() =>
    location.pathname === "/anime"
      ? "Anime"
      : location.pathname === "/following"
      ? "Actors"
      : "Home"
  );
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (location.pathname === "/anime") setActiveLink("Anime");
    else if (location.pathname === "/following") setActiveLink("Actors");
    else if (location.pathname === "/") {
      setActiveLink((prev) => (prev === "Anime" || prev === "Actors" ? "Home" : prev));
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navigation = [
    {
      name: "Home",
      href: "#home",
      icon: Home,
    },
    {
      name: "Discover",
      href: "#discovery",
      icon: Compass,
    },
    {
      name: "Trending",
      href: "#trending-now",
      icon: Sparkles,
    },
    {
      name: "History",
      href: "#history",
      icon: History,
    },
    {
      name: "Reels",
      href: "/reels",
      icon: Clapperboard,
    },
    {
      name: "Movie Reels",
      href: "/movie-reels",
      icon: Film,
    },
    {
      name: "Anime",
      href: "/anime",
      icon: Tv,
    },
    {
      name: "Actors",
      href: "/following",
      icon: Heart,
    },
  ];

  function handleNavigation(name, href) {
    setActiveLink(name);
    setMenuOpen(false);

    if (name === "Anime") {
      navigate("/anime");
      return;
    }

    if (name === "Actors") {
      navigate("/following");
      return;
    }

    if (name === "Home") {
      if (onHome) onHome();
      else navigate("/");
      return;
    }

    if (name === "History") {
      onHistory?.();
      return;
    }

    if (name === "Discover") {
      onDiscover?.();
      return;
    }

    if (name === "Trending") {
      onTrending?.();
      return;
    }

    if (name === "Reels") {
      navigate("/reels");
      return;
    }

    if (name === "Movie Reels") {
      navigate("/movie-reels");
      return;
    }

    document.querySelector(href)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleSearch() {
    setMenuOpen(false);
    if (onSearch) {
      onSearch();
    } else {
      navigate("/search");
    }
  }

  function handleWatchlist() {
    setMenuOpen(false);
    if (onWatchlist) {
      onWatchlist();
    } else {
      navigate("/?tab=Watchlist");
    }
  }

  return (
    <>
      <header className={`navbar ${isScrolled ? "scrolled" : ""}`}>
      {/* DESKTOP NAVIGATION */}
      <nav
        className={`nav-links ${menuOpen ? "active" : ""}`}
        aria-label="Main navigation"
      >
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              type="button"
              className={`nav-link ${
                activeLink === item.name ? "active" : ""
              }`}
              aria-label={item.name}
              title={item.name}
              onClick={() => handleNavigation(item.name, item.href)}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span>{item.name}</span>
            </button>
          );
        })}

        <button
          type="button"
          className="nav-link watchlist-mobile-link"
          aria-label="My Watchlist"
          title="My Watchlist"
          onClick={handleWatchlist}
        >
          <Bookmark size={16} />
          <span>My Watchlist</span>
        </button>
      </nav>

      {/* RIGHT ACTIONS - REDESIGNED PRO OVAL GLASS BUTTONS */}
      <div className="nav-actions">
        {/* Search button */}
        <button
          type="button"
          className={`nav-search-button ${location.pathname === "/search" ? "active" : ""}`}
          onClick={handleSearch}
          aria-label="Search movies"
          title="Search any movie in the world"
        >
          <Search size={16} strokeWidth={2.2} />
          <span className="nav-search-text">Search</span>
        </button>

        {/* Profile Pill */}
        <button
          className="nav-profile-pill"
          type="button"
          title={user ? "Sign out" : "Sign in or create an account"}
          onClick={() => {
            if (user) {
              logout().catch((error) => console.error("Sign out failed:", error));
            } else {
              navigate("/login");
            }
          }}
        >
          <span className="nav-avatar-box">
            <span>{user?.name?.charAt(0).toUpperCase() || "C"}</span>
          </span>
          <span className="nav-profile-name">{user?.name || "Sign in"}</span>
          {user ? <LogOut size={14} className="nav-profile-chevron" /> : <ChevronDown size={14} className="nav-profile-chevron" />}
        </button>

        {/* Mobile menu hamburger (hidden by default in FrameXTV mode) */}
        <button
          type="button"
          className="nav-mobile-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      </header>

      {/* FRAMEXTV SIGNATURE APP-LIKE FIXED MOBILE BOTTOM NAVIGATION */}
      <nav className="framex-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          onClick={() => handleNavigation("Home", "#home")}
          className={`framex-nav-tab ${activeLink === "Home" ? "active" : ""}`}
          aria-label="Home"
        >
          <Home size={18} strokeWidth={activeLink === "Home" ? 2.4 : 1.8} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigation("Anime", "/anime")}
          className={`framex-nav-tab ${activeLink === "Anime" ? "active" : ""}`}
          aria-label="Anime"
        >
          <Tv size={18} strokeWidth={activeLink === "Anime" ? 2.4 : 1.8} />
          <span>Anime</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigation("Discover", "#discovery")}
          className={`framex-nav-tab ${activeLink === "Discover" ? "active" : ""}`}
          aria-label="Discover Movies"
        >
          <Compass size={18} strokeWidth={activeLink === "Discover" ? 2.4 : 1.8} />
          <span>Discover</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigation("Movie Reels", "/movie-reels")}
          className={`framex-nav-tab ${activeLink === "Movie Reels" ? "active" : ""}`}
          aria-label="Movie Reels"
        >
          <Film size={18} strokeWidth={activeLink === "Movie Reels" ? 2.4 : 1.8} />
          <span>Movie Reels</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigation("Actors", "/following")}
          className={`framex-nav-tab ${activeLink === "Actors" ? "active" : ""}`}
          aria-label="Actors You Like"
        >
          <Heart size={18} strokeWidth={activeLink === "Actors" ? 2.4 : 1.8} />
          <span>Actors</span>
        </button>

        <button
          type="button"
          onClick={handleSearch}
          className={`framex-nav-tab ${location.pathname === "/search" ? "active" : ""}`}
          aria-label="Search titles"
        >
          <Search size={18} strokeWidth={location.pathname === "/search" ? 2.4 : 1.8} />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={handleWatchlist}
          className={`framex-nav-tab ${activeLink === "Watchlist" ? "active" : ""}`}
          aria-label="My Watchlist"
        >
          <Bookmark size={18} strokeWidth={activeLink === "Watchlist" ? 2.4 : 1.8} />
          <span>My List</span>
        </button>
      </nav>
    </>
  );
}

export default Navbar;
