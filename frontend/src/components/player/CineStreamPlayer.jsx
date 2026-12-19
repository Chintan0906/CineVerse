import { useState, useEffect, useRef, useCallback } from "react";
import {
  RotateCcw,
  Sparkles,
  Wifi,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Server,
  ShieldCheck,
  Tv,
  Film,
  Info,
  Maximize2,
  Layers,
  Languages,
  Captions,
  Volume2,
  X,
  Sliders,
  Check,
  Upload,
  FileText,
  Trash2,
  ExternalLink,
  Search,
  Play,
  Clock,
  Zap,
  SkipForward,
} from "lucide-react";

// Robust SRT & WebVTT Subtitle Parser
function parseSubtitles(content) {
  if (!content) return [];
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const blocks = normalized.trim().split(/\n\n+/);
  const cues = [];

  const parseTime = (tStr) => {
    if (!tStr) return 0;
    const cleanStr = tStr.trim().replace(",", ".").split(" ")[0];
    const parts = cleanStr.split(":");
    if (parts.length === 3) {
      return (
        parseFloat(parts[0]) * 3600 +
        parseFloat(parts[1]) * 60 +
        parseFloat(parts[2])
      );
    } else if (parts.length === 2) {
      return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
    }
    return 0;
  };

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (
      lines[0].startsWith("WEBVTT") ||
      lines[0].startsWith("NOTE") ||
      lines[0].startsWith("STYLE")
    ) {
      continue;
    }

    let timeLineIndex = 0;
    if (!lines[0].includes("-->") && lines.length > 1) {
      timeLineIndex = 1;
    }

    const timeLine = lines[timeLineIndex];
    if (!timeLine || !timeLine.includes("-->")) continue;

    const [startStr, endStr] = timeLine.split("-->");
    const textLines = lines.slice(timeLineIndex + 1);

    const start = parseTime(startStr);
    const end = parseTime(endStr);
    const text = textLines.join("\n").replace(/<[^>]*>/g, ""); // Strip HTML/formatting

    if (!isNaN(start) && !isNaN(end) && text) {
      // Filter out promotional/credit cues like free tier notices
      if (!/Unlock every source|You're on the free plan/i.test(text)) {
        cues.push({ start, end, text });
      }
    }
  }
  return cues;
}

function formatSeconds(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// High-performance streaming servers
const STREAM_SERVERS = [
  {
    id: "vidqueen",
    name: "Server 1",
    quality: "1080p / 4K Pro",
    speed: "VidQueen Edge",
    badge: "Recommended",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.vidqueen.st/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.vidqueen.st/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "movies111",
    name: "Server 2",
    quality: "1080p / 4K Stream",
    speed: "111Movies CDN",
    badge: "Top Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://111movies.net/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://111movies.net/movie/${tmdbId}`;
    },
  },
  {
    id: "vidrift",
    name: "Server 2",
    quality: "1080p / 4K UHD",
    speed: "Ultra CDN + Direct Download",
    badge: "Multi-Source",
    getUrl: (tmdbId, isTv, season, episode, currentTime, media, anilistId) => {
      const params = new URLSearchParams({
        brand: "CineVerse",
        brandColor: "0ea5e9",
        download: "1",
        showTitle: "1",
        sub: "en",
        font: "Inter",
        exit: "1",
      });
      const title = media?.title || media?.name;
      if (title) {
        params.set("title", title);
      }
      if (currentTime && Number(currentTime) >= 15) {
        params.set("startAt", String(Math.floor(Number(currentTime))));
      }
      if (tmdbId) {
        if (isTv) {
          return `https://embed.vidrift.net/embed/tv/${tmdbId}/${season || 1}/${episode || 1}?${params.toString()}`;
        }
        return `https://embed.vidrift.net/embed/movie/${tmdbId}?${params.toString()}`;
      }
      if (anilistId) {
        return `https://embed.vidrift.net/embed/anilist/${anilistId}/${episode || 1}?${params.toString()}`;
      }
      return `https://embed.vidrift.net/embed/movie/${tmdbId}?${params.toString()}`;
    },
  },
  {
    id: "eclipse",
    name: "Server 3",
    quality: "1080p Full HD",
    speed: "Ultra Fast CDN",
    badge: "Fast Mirror",
    getUrl: (tmdbId, isTv, season, episode, currentTime) => {
      const startParam = currentTime && Number(currentTime) >= 15 ? `?startAt=${Math.floor(Number(currentTime))}` : "";
      return isTv
        ? `https://vidfast.vc/tv/${tmdbId}/${season || 1}/${episode || 1}${startParam}`
        : `https://vidfast.vc/movie/${tmdbId}${startParam}`;
    },
  },
  {
    id: "animeembed",
    name: "Server 4",
    quality: "1080p Anime / Auto-Skip",
    speed: "Zero-Ad Feed",
    badge: "Anime Mirror",
    getUrl: (tmdbId, isTv, season, episode, currentTime, anilistId) => {
      const id = anilistId || "21701";
      return `https://www.animeembed.com/embed/ani/${id}/${episode || 1}?track=sub&autoSkip=1&accent=ffffff`;
    },
  },
  {
    id: "quantum",
    name: "Server 5",
    quality: "1080p Ultra HD / Auto-Skip",
    speed: "VIP Mirror",
    badge: "VIP Stream",
    getUrl: (tmdbId, isTv, season, episode, currentTime) => {
      const startParam = currentTime && Number(currentTime) >= 15 ? `&t=${Math.floor(Number(currentTime))}` : "";
      return isTv
        ? `https://cinesrc.st/embed/tv/${tmdbId}?s=${season || 1}&e=${episode || 1}&color=%23ffffff&autoplay=true&autonext=true&autoskip=true${startParam}`
        : `https://cinesrc.st/embed/movie/${tmdbId}?color=%23ffffff&autoplay=true&autoskip=true${startParam}`;
    },
  },
  {
    id: "framex",
    name: "Server 6",
    quality: "1080p / 4K Ultra HD",
    speed: "Multi-CDN HLS",
    badge: "Multi-CDN",
    getUrl: (tmdbId, isTv, season, episode, currentTime) => {
      const startParam = currentTime && Number(currentTime) >= 15 ? `&progress=${Math.floor(Number(currentTime))}` : "";
      return isTv
        ? `https://framextv.xyz/embed/${tmdbId}/${season || 1}/${episode || 1}?autoplay=1&muted=0${startParam}`
        : `https://framextv.xyz/embed/${tmdbId}?autoplay=1&muted=0${startParam}`;
    },
  },
  {
    id: "ronin",
    name: "Server 7",
    quality: "1080p Anime / Sub & Dub",
    speed: "High-Speed",
    badge: "HD Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://nontongo.win/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://nontongo.win/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "pulse",
    name: "Server 8",
    quality: "1080p Mirror",
    speed: "Buffer-Free",
    badge: "Cloud Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidsrc.su/embed/tv/${tmdbId}/${season || 1}/${episode || 1}?ds_lang=en`
        : `https://vidsrc.su/embed/movie/${tmdbId}?ds_lang=en`;
    },
  },
  {
    id: "legacy",
    name: "Server 9",
    quality: "1080p Classic",
    speed: "Multi-Mirror Network",
    badge: "Deep Catalog",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.2embed.cc/embedtv/${tmdbId}&s=${season || 1}&e=${episode || 1}`
        : `https://www.2embed.cc/embed/${tmdbId}`;
    },
  },
  {
    id: "vidnest",
    name: "Server 10",
    quality: "1080p / 4K HD",
    speed: "VidNest Stream",
    badge: "Clean HD",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidnest.fun/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidnest.fun/movie/${tmdbId}`;
    },
  },
  {
    id: "vidlink",
    name: "Server 11",
    quality: "1080p / 4K Ultra",
    speed: "VidLink Pro",
    badge: "Ultra Clean",
    getUrl: (tmdbId, isTv, season, episode, currentTime) => {
      const startParam = currentTime && Number(currentTime) >= 15 ? `&startAt=${Math.floor(Number(currentTime))}` : "";
      return isTv
        ? `https://vidlink.pro/tv/${tmdbId}/${season || 1}/${episode || 1}?primaryColor=ffffff&secondaryColor=a1a1aa&autoplay=true${startParam}`
        : `https://vidlink.pro/movie/${tmdbId}?primaryColor=ffffff&secondaryColor=a1a1aa&autoplay=true${startParam}`;
    },
  },
  {
    id: "ythd",
    name: "Server 12",
    quality: "1080p / 4K Max",
    speed: "YTHD Edge",
    badge: "Max Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://ythd.org/embed/${tmdbId}/${season || 1}-${episode || 1}`
        : `https://ythd.org/embed/${tmdbId}`;
    },
  },
  {
    id: "vidrock",
    name: "Server 13",
    quality: "1080p Ultra HD",
    speed: "VidRock Mirror",
    badge: "Fast Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidrock.net/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidrock.net/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "cinemaos",
    name: "Server 14",
    quality: "1080p / 4K HD",
    speed: "CinemaOS Player",
    badge: "Multi-Source",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://cinemaos.tech/player/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://cinemaos.tech/player/${tmdbId}`;
    },
  },
  {
    id: "nxsha",
    name: "Server 15",
    quality: "1080p Multi-Lang",
    speed: "Nxsha Global CDN",
    badge: "Multi-Lang",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://nxsha.space/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://nxsha.space/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vaplayer",
    name: "Server 16",
    quality: "1080p Full HD",
    speed: "VAPlayer Stream",
    badge: "HD Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vaplayer.ru/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vaplayer.ru/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidspark",
    name: "Server 17",
    quality: "1080p / 4K",
    speed: "VidSpark Pro",
    badge: "Fast CDN",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidnest.pro/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidnest.pro/movie/${tmdbId}`;
    },
  },
  {
    id: "vidcore_net",
    name: "Server 18",
    quality: "1080p / 4K",
    speed: "VidCore Net",
    badge: "Clean UI",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidcore.net/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidcore.net/movie/${tmdbId}`;
    },
  },
  {
    id: "xpass",
    name: "Server 19",
    quality: "1080p Mirror",
    speed: "Xpass Edge",
    badge: "Backup Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://play.xpass.top/e/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://play.xpass.top/e/movie/${tmdbId}`;
    },
  },
  {
    id: "primesrc",
    name: "Server 20",
    quality: "1080p / 4K HD",
    speed: "PrimeSrc Multi-CDN",
    badge: "Cloud Mirror",
    getUrl: (tmdbId, isTv, season, episode, currentTime, media) => {
      if (isTv) {
        return `https://primesrc.me/embed/tv?tmdb=${tmdbId}&season=${season || 1}&episode=${episode || 1}`;
      }
      const imdbId = media?.imdbId || media?.imdb_id;
      return imdbId
        ? `https://primesrc.me/embed/movie?imdb=${imdbId}`
        : `https://primesrc.me/embed/movie?tmdb=${tmdbId}`;
    },
  },
  {
    id: "vidyst",
    name: "Server 21",
    quality: "1080p / 4K Premium",
    speed: "VidY Edge",
    badge: "HD Stream",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.vidy.st/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://www.vidy.st/movie/${tmdbId}`;
    },
  },
  {
    id: "embed2stream",
    name: "Server 22",
    quality: "1080p Full HD",
    speed: "2Embed Stream",
    badge: "Fast Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.2embed.stream/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://www.2embed.stream/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "flicky",
    name: "Server 23",
    quality: "1080p Multi-Source",
    speed: "Flicky Host",
    badge: "Multi-CDN",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://flicky.host/embed/tv/?id=${tmdbId}&season=${season || 1}&episode=${episode || 1}`
        : `https://flicky.host/embed/movie/?id=${tmdbId}`;
    },
  },
  {
    id: "moviesapi",
    name: "Server 24",
    quality: "1080p Bravo Feed",
    speed: "MoviesAPI VIP",
    badge: "VIP Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://moviesapi.vip/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://moviesapi.vip/movie/${tmdbId}`;
    },
  },
  {
    id: "vixsrc",
    name: "Server 25",
    quality: "1080p / 4K Pro",
    speed: "VixSrc Edge",
    badge: "4K Stream",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vixsrc.to/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vixsrc.to/movie/${tmdbId}`;
    },
  },
  {
    id: "hdmovies",
    name: "Server 27",
    quality: "1080p Direct Ad-Free",
    speed: "HDMovies Mirror",
    badge: "Ad-Free",
    getUrl: (tmdbId, isTv, season, episode, currentTime, media) => {
      const imdbId = media?.imdbId || media?.imdb_id || tmdbId;
      return isTv
        ? `https://geffe448mik.com/play/${imdbId}&s=${season || 1}&e=${episode || 1}`
        : `https://geffe448mik.com/play/${imdbId}`;
    },
  },
  {
    id: "mplay",
    name: "Server 27",
    quality: "1080p Adaptive HD",
    speed: "MPlay CDN",
    badge: "Fast Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://rozgarlelo.modiplay.xyz/embed/tmdb/tv?id=${tmdbId}&season=${season || 1}&episode=${episode || 1}`
        : `https://rozgarlelo.modiplay.xyz/embed/tmdb/movie?id=${tmdbId}`;
    },
  },
  {
    id: "bingeapi",
    name: "Server 28",
    quality: "1080p / 4K Ad-Free",
    speed: "BingeAPI Multi-CDN",
    badge: "4K Stream",
    getUrl: (tmdbId, isTv, season, episode, currentTime) => {
      const params = new URLSearchParams({
        theme: "dark",
        color: "75e3cd",
        title: "0",
        right_click: "0",
        autoplay: "1",
        autonext: "1",
      });
      if (!currentTime || Number(currentTime) < 15) {
        params.set("resume", "0");
      }
      if (isTv) {
        const safeSeason = Math.max(1, Number(season) || 1);
        const safeEpisode = Math.max(1, Number(episode) || 1);
        return `https://bingeapi.st/embed/tv/${tmdbId}/${safeSeason}/${safeEpisode}?${params.toString()}`;
      }
      return `https://bingeapi.st/embed/movie/${tmdbId}?${params.toString()}`;
    },
  },
  {
    id: "rive",
    name: "Server 30",
    quality: "1080p / Multi-CDN",
    speed: "RiveStream",
    badge: "Multi-Source",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.rivestream.app/embed?type=tv&id=${tmdbId}&season=${season || 1}&episode=${episode || 1}`
        : `https://www.rivestream.app/embed?type=movie&id=${tmdbId}`;
    },
  },
  {
    id: "vidfast_es",
    name: "Server 31",
    quality: "1080p Spanish Audio",
    speed: "VidFast Pablo CDN",
    badge: "Spanish",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidfast.pro/tv/${tmdbId}/${season || 1}/${episode || 1}?nextButton=true&autoNext=true`
        : `https://vidfast.pro/movie/${tmdbId}?server=pablo`;
    },
  },
  {
    id: "vidfast_pt",
    name: "Server 32",
    quality: "1080p Portuguese Audio",
    speed: "VidFast Samba CDN",
    badge: "Portugues",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidfast.pro/tv/${tmdbId}/${season || 1}/${episode || 1}?nextButton=true&autoNext=true`
        : `https://vidfast.pro/movie/${tmdbId}?server=samba`;
    },
  },
  {
    id: "autoembed_co",
    name: "Server 33",
    quality: "1080p Adaptive HD",
    speed: "AutoEmbed Multi-Source",
    badge: "Auto Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://autoembed.co/tv/tmdb/${tmdbId}-${season || 1}-${episode || 1}`
        : `https://autoembed.co/movie/tmdb/${tmdbId}`;
    },
  },
  {
    id: "vidfast_pro",
    name: "Server 34",
    quality: "1080p Ultra Fast",
    speed: "VidFast Pro CDN",
    badge: "Fast Stream",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidfast.pro/tv/${tmdbId}/${season || 1}/${episode || 1}?nextButton=true&autoNext=true`
        : `https://vidfast.pro/movie/${tmdbId}`;
    },
  },
  {
    id: "vembed",
    name: "Server 35",
    quality: "1080p Direct HD",
    speed: "Vembed Click",
    badge: "Cloud Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vembed.click/play/${tmdbId}_${season || 1}_${episode || 1}`
        : `https://vembed.click/play/${tmdbId}`;
    },
  },
  {
    id: "vidsrc_mov",
    name: "Server 36",
    quality: "1080p Multi-CDN",
    speed: "VidSrcMov Stream",
    badge: "HD Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidsrc.mov/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidsrc.mov/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "embedmaster",
    name: "Server 37",
    quality: "1080p Master Feed",
    speed: "EmbedMaster",
    badge: "Multi-Source",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://embedmaster.link/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://embedmaster.link/movie/${tmdbId}`;
    },
  },
  {
    id: "vidgold",
    name: "Server 38",
    quality: "1080p Gold Stream",
    speed: "VidGold Edge",
    badge: "VIP Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.vidgold.net/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.vidgold.net/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "cinezo",
    name: "Server 39",
    quality: "1080p Live CDN",
    speed: "Cinezo Player",
    badge: "Fast CDN",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.cinezo.live/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.cinezo.live/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidmario",
    name: "Server 40",
    quality: "1080p Full HD",
    speed: "VidMario Player",
    badge: "HD Stream",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.vidmario.net/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.vidmario.net/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidora",
    name: "Server 41",
    quality: "1080p Autoplay HD",
    speed: "Vidora Cloud",
    badge: "Fast Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidora.ac/tv/${tmdbId}/${season || 1}/${episode || 1}?autoplay=true`
        : `https://vidora.ac/movie/${tmdbId}?autoplay=true`;
    },
  },
  {
    id: "vidup",
    name: "Server 42",
    quality: "1080p Ultra HD",
    speed: "VidUp Edge",
    badge: "Clean UI",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidup.to/tv/${tmdbId}/${season || 1}/${episode || 1}?autoPlay=true`
        : `https://vidup.to/movie/${tmdbId}?autoPlay=true`;
    },
  },
  {
    id: "vumeto",
    name: "Server 43",
    quality: "1080p Live Stream",
    speed: "Vumeto Node",
    badge: "Cloud Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.vumeto.live/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.vumeto.live/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "chillflix",
    name: "Server 45",
    quality: "1080p Smooth HD",
    speed: "Chillflix CDN",
    badge: "Mirror",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.chillflix.pw/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://www.chillflix.pw/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidsrc_me",
    name: "Server 46",
    quality: "1080p Deep Catalog",
    speed: "VidSrc.me Edge",
    badge: "Classic HD",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidsrc.me/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidsrc.me/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidsrc_sh",
    name: "Server 47",
    quality: "1080p Mirror",
    speed: "VidSrc.sh",
    badge: "Backup Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidsrc.sh/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidsrc.sh/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "vidfast_net",
    name: "Server 48",
    quality: "1080p Fast CDN",
    speed: "VidFast Net",
    badge: "HD Stream",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidfast.net/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidfast.net/movie/${tmdbId}`;
    },
  },
  {
    id: "moonflix",
    name: "Server 49",
    quality: "1080p Cinema Stream",
    speed: "Moonflix Node",
    badge: "Multi-CDN",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://player.moonflix.website/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://player.moonflix.website/movie/${tmdbId}`;
    },
  },
  {
    id: "lemovie",
    name: "Server 50",
    quality: "1080p Global Mirror",
    speed: "LEMovie Edge",
    badge: "Backup Feed",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://embed.lemovie.site/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://embed.lemovie.site/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "insertunit",
    name: "Server 51",
    quality: "1080p Russian Ad-Free",
    speed: "InsertUnit IMDb Node",
    badge: "Ad-Free",
    getUrl: (tmdbId, isTv, season, episode, currentTime, media) => {
      const imdbId = media?.imdbId || media?.imdb_id || tmdbId;
      return isTv
        ? `https://api.insertunit.ws/embed/imdb/${imdbId}?season=${season || 1}&episode=${episode || 1}`
        : `https://api.insertunit.ws/embed/imdb/${imdbId}`;
    },
  },
  {
    id: "frembed_click",
    name: "Server 52",
    quality: "1080p French Ad-Free",
    speed: "Frembed Click Mirror",
    badge: "Ad-Free",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://frembed.click/api/serie.php?id=${tmdbId}&sa=${season || 1}&epi=${episode || 1}`
        : `https://frembed.click/api/film.php?id=${tmdbId}`;
    },
  },
  {
    id: "vidlux",
    name: "Server 53",
    quality: "1080p / 4K Ad-Free",
    speed: "VidLux Stream",
    badge: "Ad-Free",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidlux.online/embed/tv/${tmdbId}/${season || 1}/${episode || 1}?color=e11d48&autoplay=true`
        : `https://vidlux.online/embed/movie/${tmdbId}?color=e11d48&autoplay=true`;
    },
  },
  {
    id: "streammafia",
    name: "Server 53",
    quality: "1080p Zero-Ad Stream",
    speed: "StreamMafia Node",
    badge: "Ad-Free",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://nhdapi.com/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://nhdapi.com/movie/${tmdbId}`;
    },
  },
  {
    id: "cinelite",
    name: "Server 54",
    quality: "1080p / 4K Smart Resume",
    speed: "CineLite Embed",
    badge: "Smart Player",
    getUrl: (tmdbId, isTv, season, episode, currentTime, media, anilistId) => {
      const params = new URLSearchParams({
        color: "mint",
        quality: "1080p",
      });
      if (currentTime && Number(currentTime) >= 15) {
        params.set("t", String(Math.floor(Number(currentTime))));
      } else {
        params.set("reset", "1");
      }
      const isAnimeTitle = Boolean(
        anilistId &&
          isTv &&
          (media?.mediaType === "anime" ||
            (String(media?.originalLanguage || "").toLowerCase() === "ja" &&
              Array.isArray(media?.genres) &&
              media.genres.some((g) => /anim/i.test(String(g)))))
      );
      if (isAnimeTitle) {
        return `https://embed.cinelite.st/anime/${anilistId}/${Math.max(1, Number(episode) || 1)}?${params.toString()}`;
      }
      if (isTv) {
        return `https://embed.cinelite.st/tv/${tmdbId}/${Math.max(1, Number(season) || 1)}/${Math.max(1, Number(episode) || 1)}?${params.toString()}`;
      }
      return `https://embed.cinelite.st/movie/${tmdbId}?${params.toString()}`;
    },
  },
];

// Internal extraction providers available within Server FrameX (FrameX Multi-Tier Pipeline)
const FRAMEX_SUB_SERVERS = [
  {
    id: "barbarian",
    name: "Barbarian I",
    badge: "Multi-Sub",
    quality: "Ultra-Fast HLS & Subtitles",
    provider: "barbarian",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://framextv.xyz/embed/${tmdbId}/${season || 1}/${episode || 1}?server=barbarian&autoplay=1&muted=0`
        : `https://framextv.xyz/embed/${tmdbId}?server=barbarian&autoplay=1&muted=0`;
    },
  },
  {
    id: "archer",
    name: "Archer II",
    badge: "4K UHD",
    quality: "Multi-Audio Tracks & 4K UHD",
    provider: "archer",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://framextv.xyz/embed/${tmdbId}/${season || 1}/${episode || 1}?server=archer&autoplay=1&muted=0`
        : `https://framextv.xyz/embed/${tmdbId}?server=archer&autoplay=1&muted=0`;
    },
  },
  {
    id: "goblin",
    name: "Goblin III",
    badge: "Fast Mirror",
    quality: "Automatic Stream Mirror",
    provider: "goblin",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://framextv.xyz/embed/${tmdbId}/${season || 1}/${episode || 1}?server=goblin&autoplay=1&muted=0`
        : `https://framextv.xyz/embed/${tmdbId}?server=goblin&autoplay=1&muted=0`;
    },
  },
  {
    id: "pekka",
    name: "P.E.K.K.A IV",
    badge: "1080p Pure",
    quality: "1080p Uncompressed High-Bitrate",
    provider: "pekka",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://framextv.xyz/embed/${tmdbId}/${season || 1}/${episode || 1}?server=pekka&autoplay=1&muted=0`
        : `https://framextv.xyz/embed/${tmdbId}?server=pekka&autoplay=1&muted=0`;
    },
  },
];

// Internal mirror servers available within Server Quantum (CineSrc Cluster)
const QUANTUM_SUB_SERVERS = [
  {
    id: "cinesrc-auto",
    name: "CineSrc Pro",
    badge: "Auto-Skip",
    quality: "1080p Ultra HD / Auto-Skip",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://cinesrc.st/embed/tv/${tmdbId}?s=${season || 1}&e=${episode || 1}&color=%23ffffff&autoplay=true&autonext=true&autoskip=true`
        : `https://cinesrc.st/embed/movie/${tmdbId}?color=%23ffffff&autoplay=true&autoskip=true`;
    },
  },
  {
    id: "cinesrc-fast",
    name: "CineSrc Fast CDN",
    badge: "Fast Stream",
    quality: "1080p Ultra Fast CDN",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://cinesrc.st/embed/tv/${tmdbId}?s=${season || 1}&e=${episode || 1}&color=%23ffffff&autoplay=true&autonext=true&prioritize=true`
        : `https://cinesrc.st/embed/movie/${tmdbId}?color=%23ffffff&autoplay=true&prioritize=true`;
    },
  },
  {
    id: "cinesrc-uncut",
    name: "CineSrc Cinema",
    badge: "Uncut Intro",
    quality: "1080p Full Experience",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://cinesrc.st/embed/tv/${tmdbId}?s=${season || 1}&e=${episode || 1}&color=%23ffffff&autoplay=true&autonext=true&autoskip=false`
        : `https://cinesrc.st/embed/movie/${tmdbId}?color=%23ffffff&autoplay=true&autoskip=false`;
    },
  },
];

// Dedicated anime sub-tracks for AnimeEmbed (Server Kage)
const ANIMEEMBED_SUB_SERVERS = [
  {
    id: "sub",
    name: "Japanese Sub",
    badge: "Auto-Skip",
    quality: "1080p Original Sub",
    getUrl: (aniId, episode) =>
      `https://www.animeembed.com/embed/ani/${aniId}/${episode || 1}?track=sub&autoSkip=1&accent=ffffff`,
  },
  {
    id: "dub",
    name: "English Dub",
    badge: "English Audio",
    quality: "1080p English Dub",
    getUrl: (aniId, episode) =>
      `https://www.animeembed.com/embed/ani/${aniId}/${episode || 1}?track=dub&autoSkip=1&accent=ffffff`,
  },
  {
    id: "uncut",
    name: "Full Opening (Sub)",
    badge: "Full Song",
    quality: "1080p Uncut Intro",
    getUrl: (aniId, episode) =>
      `https://www.animeembed.com/embed/ani/${aniId}/${episode || 1}?track=sub&autoSkip=0&accent=ffffff`,
  },
];

// Internal mirror servers available within Server Legacy (High-Performance CDN Cluster)
const LEGACY_SUB_SERVERS = [
  {
    id: "prime",
    name: "Legacy Prime",
    badge: "Auto Stream",
    quality: "1080p Dynamic",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://www.2embed.cc/embedtv/${tmdbId}&s=${season || 1}&e=${episode || 1}`
        : `https://www.2embed.cc/embed/${tmdbId}`;
    },
  },
  {
    id: "velocity",
    name: "Mirror Velocity",
    badge: "Fast HD",
    quality: "1080p Direct",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://vidsrc.buzz/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://vidsrc.buzz/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "prism",
    name: "Mirror Prism",
    badge: "Direct Stream",
    quality: "1080p Stable",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://videm.xyz/embed/tv/${tmdbId}/${season || 1}/${episode || 1}`
        : `https://videm.xyz/embed/movie/${tmdbId}`;
    },
  },
  {
    id: "flux",
    name: "Mirror Flux",
    badge: "Cloud Stream",
    quality: "1080p Cloud",
    getUrl: (tmdbId, isTv, season, episode) => {
      return isTv
        ? `https://streamsrcs.2embed.cc/vcr-tv?tmdb=${tmdbId}&s=${season || 1}&e=${episode || 1}`
        : `https://streamsrcs.2embed.cc/vcr?tmdb=${tmdbId}`;
    },
  },
];

const STORAGE_KEYS = {
  ACTIVE_SERVER: "cineverse_active_server_v5",
  FRAMEX_SUB: "cineverse_framex_sub_id",
  QUANTUM_SUB: "cineverse_quantum_sub_id",
  ANIME_SUB: "cineverse_anime_sub_id",
  LEGACY_SUB: "cineverse_legacy_sub_id",
};

function CineStreamPlayer({
  media,
  onProgress,
  onStartOver,
  seasons = [],
  episodes = [],
  onSeasonChange,
  onEpisodeChange,
}) {
  const [activeServer, setActiveServer] = useState(() => {
    if (media?.resumePlayback && Number(media.currentTime) >= 15) {
      const resumeServer = STREAM_SERVERS.find((server) => server.id === "vidrift");
      if (resumeServer) return resumeServer;
    }

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlServer = urlParams.get("server");
      const savedId =
        urlServer ||
        localStorage.getItem(STORAGE_KEYS.ACTIVE_SERVER) ||
        sessionStorage.getItem(STORAGE_KEYS.ACTIVE_SERVER);
      if (savedId) {
        const found = STREAM_SERVERS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {
      // ignore
    }
    return STREAM_SERVERS[0];
  });

  const [serverStartTime, setServerStartTime] = useState(() =>
    media?.resumePlayback ? Number(media?.currentTime || 0) : 0
  );
  const [serverPage, setServerPage] = useState(() => {
    const idx = STREAM_SERVERS.findIndex((s) => s.id === activeServer.id);
    return idx >= 0 ? Math.floor(idx / 8) : 0;
  });
  const liveTimeRef = useRef(media?.resumePlayback ? Number(media?.currentTime || 0) : 0);

  // Lock background document scroll while player overlay is open so only 1 scrollbar exists
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const [framexSubServer, setFramexSubServer] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.FRAMEX_SUB);
      if (savedId) {
        const found = FRAMEX_SUB_SERVERS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {}
    return FRAMEX_SUB_SERVERS[0];
  });

  const [quantumSubServer, setQuantumSubServer] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.QUANTUM_SUB);
      if (savedId) {
        const found = QUANTUM_SUB_SERVERS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {}
    return QUANTUM_SUB_SERVERS[0];
  });

  const [animeEmbedSubServer, setAnimeEmbedSubServer] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.ANIME_SUB);
      if (savedId) {
        const found = ANIMEEMBED_SUB_SERVERS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {}
    return ANIMEEMBED_SUB_SERVERS[0];
  });

  const [legacySubServer, setLegacySubServer] = useState(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.LEGACY_SUB);
      if (savedId) {
        const found = LEGACY_SUB_SERVERS.find((s) => s.id === savedId);
        if (found) return found;
      }
    } catch {}
    return LEGACY_SUB_SERVERS[0];
  });
  const [anilistId, setAnilistId] = useState(null);
  const [resolvedImdbId, setResolvedImdbId] = useState(() => media?.imdbId || media?.imdb_id || "");
  const [reloadKey, setReloadKey] = useState(0);
  const [isChanging, setIsChanging] = useState(false);
  const [showAudioSubModal, setShowAudioSubModal] = useState(false);
  const [audioSubTab, setAudioSubTab] = useState("customSub"); // "customSub" | "subtitles" | "audio"

  // Universal Custom Subtitle Engine State
  const [customCues, setCustomCues] = useState([]);
  const [customSubName, setCustomSubName] = useState("");
  const [subOffset, setSubOffset] = useState(0.0); // seconds offset
  const [subEnabled, setSubEnabled] = useState(true);
  const [subSize, setSubSize] = useState(() => {
    try {
      return localStorage.getItem("cineverse_sub_size_pref") || "normal";
    } catch {
      return "normal";
    }
  });
  const [subBg, setSubBg] = useState(() => {
    try {
      return localStorage.getItem("cineverse_sub_bg_pref") || "none";
    } catch {
      return "none";
    }
  });
  const [subColor, setSubColor] = useState(() => {
    try {
      return localStorage.getItem("cineverse_sub_color_pref") || "#ffffff";
    } catch {
      return "#ffffff";
    }
  });
  const [subPosition, setSubPosition] = useState(() => {
    try {
      return localStorage.getItem("cineverse_sub_pos_pref") || "bottom";
    } catch {
      return "bottom";
    }
  });

  const updateSubBg = (bg) => {
    setSubBg(bg);
    try { localStorage.setItem("cineverse_sub_bg_pref", bg); } catch {}
  };

  const updateSubColor = (col) => {
    setSubColor(col);
    try { localStorage.setItem("cineverse_sub_color_pref", col); } catch {}
  };

  const updateSubSize = (sz) => {
    setSubSize(sz);
    try { localStorage.setItem("cineverse_sub_size_pref", sz); } catch {}
  };

  const updateSubPosition = (pos) => {
    setSubPosition(pos);
    try { localStorage.setItem("cineverse_sub_pos_pref", pos); } catch {}
  };

  const [currentPlayTime, setCurrentPlayTime] = useState(0);
  const [subPlaying, setSubPlaying] = useState(true);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [autoNextCountdown, setAutoNextCountdown] = useState(null);
  const [autoNextEnabled, setAutoNextEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem("cineverse_autonext_pref");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const autoNextEnabledRef = useRef(autoNextEnabled);
  autoNextEnabledRef.current = autoNextEnabled;
  const iframeRef = useRef(null);
  const screenBoxRef = useRef(null);
  const fileInputRef = useRef(null);
  const mediaRef = useRef(media);
  const onProgressRef = useRef(onProgress);
  const nextUpTargetRef = useRef(null);

  mediaRef.current = media;
  onProgressRef.current = onProgress;

  const tmdbId = String(media?.tmdbId || media?.id || "");
  const isTv = Boolean(media?.mediaType === "tv" || media?.isTV);
  const propSeason = Number(media?.season || 1);
  const propEpisode = Number(media?.episode || 1);

  const [currSeason, setCurrSeason] = useState(propSeason);
  const [currEpisode, setCurrEpisode] = useState(propEpisode);

  // Subtitle settings & customization modal launcher
  const handleSubtitleButtonClick = useCallback(() => {
    setAudioSubTab("subtitles");
    setShowAudioSubModal(true);
  }, []);

  useEffect(() => {
    setCurrSeason(propSeason);
  }, [propSeason]);

  useEffect(() => {
    setCurrEpisode(propEpisode);
  }, [propEpisode]);

  // Clean up legacy Eclipse sub-server cache
  useEffect(() => {
    try {
      localStorage.removeItem("cineverse_eclipse_sub_id");
    } catch {}
  }, []);

  // Dynamic AniList ID resolution for AnimeEmbed (Server Kage)
  useEffect(() => {
    if (!media?.title) return;
    const cleanTitle = media.title
      .replace(/\s*\(?\d{4}\)?$/g, "")
      .replace(/:\s*Season\s*\d+/gi, "")
      .trim();

    const cacheKey = `cine_ani_id_${cleanTitle.toLowerCase()}_s${currSeason}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        setAnilistId(cached);
        return;
      }
    } catch {
      // ignore
    }

    let active = true;
    let searchTitle = cleanTitle;
    if (currSeason > 1 && !searchTitle.toLowerCase().includes("season")) {
      searchTitle = `${cleanTitle} Season ${currSeason}`;
    }

    const fetchAni = (term) => {
      return fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `query ($search: String) {
            Media (search: $search, type: ANIME) {
              id
            }
          }`,
          variables: { search: term },
        }),
      }).then((res) => res.json());
    };

    fetchAni(searchTitle)
      .then((json) => {
        if (!active) return;
        const id = json?.data?.Media?.id;
        if (id) {
          setAnilistId(String(id));
          try {
            sessionStorage.setItem(cacheKey, String(id));
          } catch {}
        } else if (searchTitle !== cleanTitle) {
          return fetchAni(cleanTitle).then((res2) => {
            if (!active) return;
            const fallbackId = res2?.data?.Media?.id;
            if (fallbackId) {
              setAnilistId(String(fallbackId));
              try {
                sessionStorage.setItem(cacheKey, String(fallbackId));
              } catch {}
            }
          });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [media?.title, currSeason]);

  // Resolve IMDb ID from TMDB external_ids if not already provided on media (for Hdmovies / Primesrc / Jade)
  useEffect(() => {
    const existingImdb = media?.imdbId || media?.imdb_id;
    if (existingImdb) {
      setResolvedImdbId(existingImdb);
      return undefined;
    }
    if (!tmdbId || !/^\d+$/.test(tmdbId)) return undefined;

    const cacheKey = `cine_imdb_id_${isTv ? "tv" : "movie"}_${tmdbId}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        setResolvedImdbId(cached);
        return undefined;
      }
    } catch {}

    let active = true;
    const isLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const apiBase =
      import.meta.env.VITE_API_BASE_URL ||
      (isLocal ? "http://localhost:3000/api" : "/api");

    fetch(`${apiBase}/tmdb/${isTv ? "tv" : "movie"}/${tmdbId}/external_ids`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        const foundImdb = json?.imdb_id || "";
        if (foundImdb) {
          setResolvedImdbId(foundImdb);
          try {
            sessionStorage.setItem(cacheKey, foundImdb);
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [tmdbId, isTv, media?.imdbId, media?.imdb_id]);

  // Available seasons list
  const rawSeasons = (seasons?.length ? seasons : media?.seasons || media?.availableSeasons || [])
    .filter((s) => s && (Number(s.season_number) >= 0 || Number(s.seasonNumber) >= 0))
    .map((s) => ({
      ...s,
      season_number: s.season_number != null ? Number(s.season_number) : Number(s.seasonNumber),
    }));
  const seasonList = rawSeasons.length > 0
    ? rawSeasons
    : [{ season_number: currSeason, name: `Season ${currSeason}` }];

  // Fallback episodes if TMDB episode list is still fetching or empty
  const currentSeasonObj = seasonList.find((s) => Number(s.season_number) === Number(currSeason));
  const epCount = Math.max(1, Math.min(100, Number(currentSeasonObj?.episode_count) || 10));
  const fallbackEpisodes = Array.from({ length: epCount }, (_, i) => ({
    episodeNumber: i + 1,
    name: `Episode ${i + 1}`,
  }));

  const episodeList = episodes?.length > 0 ? episodes : fallbackEpisodes;

  // Current episode title
  const currentEpData = episodeList.find((e) => Number(e?.episodeNumber || e?.episode_number) === Number(currEpisode));
  const currentEpTitle = currentEpData?.name || media?.episodeTitle || `Episode ${currEpisode}`;

  // Handle custom subtitle file parsing
  const handleSubtitleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === "string") {
        const parsed = parseSubtitles(text);
        if (parsed.length > 0) {
          setCustomCues(parsed);
          setCustomSubName(file.name);
          setSubEnabled(true);
          setAudioSubTab("customSub");
          setShowAudioSubModal(true);
        } else {
          alert("Could not parse subtitle file. Please provide a standard .srt or .vtt file.");
        }
      }
    };
    reader.readAsText(file);
  };

  const handleClearSubtitles = () => {
    setCustomCues([]);
    setCustomSubName("");
    setSubOffset(0.0);
  };

  const handleOffsetChange = (delta) => {
    setSubOffset((prev) => parseFloat((prev + delta).toFixed(2)));
  };

  // Global window drag-and-drop listener so dropping files over the iframe works 100% of the time
  useEffect(() => {
    let dragCounter = 0;

    const handleDragEnter = (e) => {
      if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes("Files")) {
        dragCounter++;
        setIsDraggingFile(true);
      }
    };

    const handleDragLeave = (e) => {
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        setIsDraggingFile(false);
      }
    };

    const handleDragOver = (e) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "copy";
      }
    };

    const handleDrop = (e) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDraggingFile(false);
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleSubtitleFile(e.dataTransfer.files[0]);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
    };
  }, []);

  const handleSeasonSelect = (newSeason) => {
    setCurrSeason(newSeason);
    setCurrEpisode(1);
    setReloadKey((prev) => prev + 1);
    if (onSeasonChange) {
      onSeasonChange(newSeason);
    }
  };

  const handleEpisodeSelect = (newEpisode) => {
    setCurrEpisode(newEpisode);
    setReloadKey((prev) => prev + 1);
    if (onEpisodeChange) {
      onEpisodeChange(newEpisode);
    }
  };

  // Listen for playback events (Real-time telemetry and video playback seconds)
  useEffect(() => {
    let lastSavedAt = 0;
    let bingeDuration = 0;
    const handleMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      // 1. VidLink.pro & VidFast (Server Eclipse) messages
      if (
        event.origin === "https://vidlink.pro" ||
        event.origin?.includes("vidfast") ||
        event.data?.type === "PLAYER_EVENT"
      ) {
        const playerEvent = event.data?.type === "PLAYER_EVENT" ? event.data.data : null;
        if (!playerEvent) return;

        if (playerEvent.event === "timeupdate" && typeof playerEvent.currentTime === "number") {
          setCurrentPlayTime(playerEvent.currentTime);
          setSubPlaying(true);
          if (Date.now() - lastSavedAt >= 15000) {
            const currentMedia = mediaRef.current;
            onProgressRef.current?.(
              currentMedia,
              playerEvent.currentTime,
              playerEvent.duration,
              { season: currSeason, episode: currEpisode }
            );
            lastSavedAt = Date.now();
          }
        } else if (playerEvent.event === "pause") {
          setSubPlaying(false);
        } else if (playerEvent.event === "play") {
          setSubPlaying(true);
        } else if (playerEvent.event === "seeked" && typeof playerEvent.currentTime === "number") {
          setCurrentPlayTime(playerEvent.currentTime);
        } else if (playerEvent.event === "ended") {
          setSubPlaying(false);
          if (autoNextEnabledRef.current && nextUpTargetRef.current) {
            setAutoNextCountdown(8);
          }
        }
      }

      // 2. CineSrc (cinesrc.st) postMessage API
      if (event.origin === "https://cinesrc.st") {
        const eventData = event.data;
        if (!eventData || typeof eventData !== "object") return;
        const type = eventData.type;

        if (type === "cinesrc:play") {
          setSubPlaying(true);
        } else if (type === "cinesrc:pause") {
          setSubPlaying(false);
        } else if (type === "cinesrc:timeupdate") {
          const { currentTime, duration } = eventData;
          if (typeof currentTime === "number") {
            setCurrentPlayTime(currentTime);
            setSubPlaying(true);
            if (Date.now() - lastSavedAt >= 15000) {
              const currentMedia = mediaRef.current;
              onProgressRef.current?.(
                currentMedia,
                currentTime,
                duration,
                { season: currSeason, episode: currEpisode }
              );
              lastSavedAt = Date.now();
            }
          }
        } else if (type === "cinesrc:nextepisode") {
          const nextEp = Number(eventData.episode);
          const nextSeason = Number(eventData.season);
          if (nextSeason && nextSeason !== currSeason) {
            handleSeasonSelect(nextSeason);
          }
          if (nextEp && nextEp !== currEpisode) {
            if (eventData.internalNavigation) {
              setCurrEpisode(nextEp);
              if (onEpisodeChange) onEpisodeChange(nextEp);
            } else {
              handleEpisodeSelect(nextEp);
            }
          }
        }
      }

      // 3. FrameXTV (framextv.xyz) postMessage API
      if (event.origin?.includes("framextv") || event.data?.event?.startsWith("frameXTV:")) {
        const eventData = event.data;
        if (!eventData || typeof eventData !== "object") return;
        const ev = eventData.event;

        if (ev === "frameXTV:timeupdate") {
          const currentTime = Number(eventData.currentTime || 0);
          const duration = Number(eventData.duration || 0);
          if (currentTime > 0) {
            setCurrentPlayTime(currentTime);
            setSubPlaying(true);
            if (Date.now() - lastSavedAt >= 15000) {
              const currentMedia = mediaRef.current;
              onProgressRef.current?.(
                currentMedia,
                currentTime,
                duration,
                { season: currSeason, episode: currEpisode }
              );
              lastSavedAt = Date.now();
            }
          }
        } else if (ev === "frameXTV:play") {
          setSubPlaying(true);
        } else if (ev === "frameXTV:pause") {
          setSubPlaying(false);
        }
      }

      // 4. VidRift (embed.vidrift.net & embed.vidrift.in) postMessage API
      if (
        event.origin === "https://embed.vidrift.net" ||
        event.origin === "https://embed.vidrift.in" ||
        (typeof event.data?.type === "string" && event.data.type.startsWith("vidrift:"))
      ) {
        const eventData = event.data;
        if (!eventData || typeof eventData !== "object") return;
        const type = eventData.type;

        if (type === "vidrift:progress") {
          const currentTime = Number(eventData.currentTime || 0);
          const duration = Number(eventData.duration || 0);
          if (currentTime > 0) {
            setCurrentPlayTime(currentTime);
            setSubPlaying(true);
            if (Date.now() - lastSavedAt >= 15000) {
              const currentMedia = mediaRef.current;
              onProgressRef.current?.(
                currentMedia,
                currentTime,
                duration,
                { season: currSeason, episode: currEpisode }
              );
              lastSavedAt = Date.now();
            }
          }
        } else if (type === "vidrift:unpaused" || type === "vidrift:play") {
          setSubPlaying(true);
        } else if (type === "vidrift:paused" || type === "vidrift:pause") {
          setSubPlaying(false);
        } else if (type === "vidrift:episode") {
          const nextEp = Number(eventData.episode);
          const nextSeason = Number(eventData.season);
          if (nextSeason && nextSeason !== currSeason) {
            handleSeasonSelect(nextSeason);
          }
          if (nextEp && nextEp !== currEpisode) {
            setCurrEpisode(nextEp);
            if (onEpisodeChange) onEpisodeChange(nextEp);
          }
        } else if (type === "vidrift:ended") {
          setSubPlaying(false);
          if (autoNextEnabledRef.current && nextUpTargetRef.current) {
            setAutoNextCountdown(8);
          }
        }
      }

      // 5. BingeAPI (bingeapi.st) postMessage API
      if (
        event.origin === "https://bingeapi.st" ||
        event.data?.source === "bingeapi_player"
      ) {
        const eventData = event.data;
        if (!eventData || typeof eventData !== "object") return;
        const ev = eventData.event;
        const info = eventData.info;

        if (ev === "duration" && typeof info === "number" && info > 0) {
          bingeDuration = info;
        } else if (ev === "time" && typeof info === "number") {
          setCurrentPlayTime(info);
          setSubPlaying(true);
          if (Date.now() - lastSavedAt >= 15000) {
            const currentMedia = mediaRef.current;
            onProgressRef.current?.(
              currentMedia,
              info,
              bingeDuration || 0,
              { season: currSeason, episode: currEpisode }
            );
            lastSavedAt = Date.now();
          }
        } else if (ev === "seek" && typeof info === "number") {
          setCurrentPlayTime(info);
        } else if (ev === "play") {
          setSubPlaying(true);
        } else if (ev === "pause") {
          setSubPlaying(false);
        } else if (ev === "ended") {
          setSubPlaying(false);
          if (autoNextEnabledRef.current && nextUpTargetRef.current) {
            setAutoNextCountdown(8);
          }
        }
      }

      // 6. CineLite (embed.cinelite.st) postMessage API
      if (event.origin === "https://embed.cinelite.st") {
        const eventData = event.data;
        if (!eventData || typeof eventData !== "object") return;
        const type = eventData.type;

        if (type === "CINELITE_PLAYBACK_PROGRESS" && eventData.payload) {
          const p = eventData.payload;
          const timeSec = Number(p.currentTime) || 0;
          const durationSec = Number(p.duration) || 0;
          const epSeason = Number(p.season) || currSeason;
          const epNum = Number(p.episode) || currEpisode;

          if (timeSec >= 0) setCurrentPlayTime(timeSec);
          if (p.completed) {
            setSubPlaying(false);
            if (autoNextEnabledRef.current && nextUpTargetRef.current) {
              setAutoNextCountdown(8);
            }
          }
          if (timeSec > 0 && durationSec > 0 && (Date.now() - lastSavedAt >= 10000 || p.completed)) {
            onProgressRef.current?.(mediaRef.current, timeSec, durationSec, {
              season: epSeason,
              episode: epNum,
            });
            lastSavedAt = Date.now();
          }
        } else if (type === "CINELITE_PLAYER_STATE") {
          setSubPlaying(Boolean(eventData.playing));
        } else if (type === "CINELITE_EPISODE_CHANGED") {
          const nextSeason = Number(eventData.season);
          const nextEp = Number(eventData.episode);
          if (nextSeason && nextSeason !== currSeason) {
            handleSeasonSelect(nextSeason);
          }
          if (nextEp && nextEp !== currEpisode) {
            setCurrEpisode(nextEp);
            if (onEpisodeChange) onEpisodeChange(nextEp);
          }
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [currSeason, currEpisode, onEpisodeChange, onSeasonChange]);

  // Fallback timer for custom subtitles on servers without postMessage
  useEffect(() => {
    if (!customCues.length || !subPlaying || activeServer.id === "vidrift" || activeServer.id === "quantum") return undefined;
    const timer = setInterval(() => {
      setCurrentPlayTime((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [customCues.length, subPlaying, activeServer.id]);

  // Compute active subtitle line
  const effectiveTime = currentPlayTime + subOffset;
  const activeCue = customCues.find(
    (cue) => effectiveTime >= cue.start && effectiveTime <= cue.end
  );
  const activeSubtitleText = activeCue ? activeCue.text : "";

  // Keep liveTimeRef synced with currentPlayTime so switching servers preserves exact playback position
  useEffect(() => {
    if (Number(currentPlayTime) > 0) {
      liveTimeRef.current = Number(currentPlayTime);
    }
  }, [currentPlayTime]);

  // Compute Next Episode target for TV/Anime Up-Next bar & auto-next countdown
  const nextUpTarget = (() => {
    if (!isTv) return null;
    const nextNum = Number(currEpisode) + 1;
    const nextEpInSeason = Array.isArray(episodeList)
      ? episodeList.find((ep) => Number(ep.episodeNumber ?? ep.episode_number) === nextNum)
      : null;
    if (nextEpInSeason) {
      return {
        season: Number(currSeason),
        episode: nextNum,
        title: nextEpInSeason.name || `Episode ${nextNum}`,
        isNewSeason: false,
      };
    }
    const nextSeasonNum = Number(currSeason) + 1;
    const hasNextSeason = Array.isArray(seasonList)
      ? seasonList.some((s) => Number(s.season_number) === nextSeasonNum)
      : false;
    if (hasNextSeason) {
      return {
        season: nextSeasonNum,
        episode: 1,
        title: `Season ${nextSeasonNum} Premiere`,
        isNewSeason: true,
      };
    }
    return null;
  })();
  nextUpTargetRef.current = nextUpTarget;

  const handlePlayNextUp = useCallback(() => {
    const target = nextUpTargetRef.current;
    setAutoNextCountdown(null);
    if (!target) return;
    if (target.isNewSeason) {
      handleSeasonSelect(target.season);
    } else {
      handleEpisodeSelect(target.episode);
    }
  }, [currSeason, currEpisode]);

  useEffect(() => {
    setAutoNextCountdown(null);
  }, [tmdbId, currSeason, currEpisode]);

  useEffect(() => {
    if (autoNextCountdown === null) return undefined;
    if (autoNextCountdown <= 0) {
      handlePlayNextUp();
      return undefined;
    }
    const timer = setTimeout(() => {
      setAutoNextCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoNextCountdown, handlePlayNextUp]);

  const handleSelectServer = (server) => {
    if (server.id === activeServer.id) return;
    const resumeAt = Math.max(Number(liveTimeRef.current) || 0, Number(currentPlayTime) || 0);
    setServerStartTime(resumeAt);
    setIsChanging(true);
    setActiveServer(server);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SERVER, server.id);
      sessionStorage.setItem(STORAGE_KEYS.ACTIVE_SERVER, server.id);
      const url = new URL(window.location.href);
      url.searchParams.set("server", server.id);
      window.history.replaceState({}, "", url.toString());
    } catch {}
    setReloadKey((prev) => prev + 1);
    setTimeout(() => setIsChanging(false), 300);
  };

  const handleReload = () => {
    setIsChanging(true);
    setReloadKey((prev) => prev + 1);
    setTimeout(() => setIsChanging(false), 300);
  };

  const handleStartOverPlayer = () => {
    setServerStartTime(0);
    liveTimeRef.current = 0;
    setCurrentPlayTime(0);
    setAutoNextCountdown(null);
    setIsChanging(true);
    setReloadKey((prev) => prev + 1);
    onStartOver?.(mediaRef.current, { season: currSeason, episode: currEpisode });
    setTimeout(() => setIsChanging(false), 300);
  };

  const handleToggleAutoNext = () => {
    setAutoNextEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cineverse_autonext_pref", String(next));
      } catch {}
      if (!next) setAutoNextCountdown(null);
      return next;
    });
  };

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(
        Boolean(
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
        )
      );
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    document.addEventListener("mozfullscreenchange", handleFsChange);
    document.addEventListener("MSFullscreenChange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
      document.removeEventListener("mozfullscreenchange", handleFsChange);
      document.removeEventListener("MSFullscreenChange", handleFsChange);
    };
  }, []);

  const handleFullscreen = () => {
    const el = screenBoxRef.current;
    if (!el) return;

    const fsElement =
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement;

    if (fsElement || isFullscreen) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
      setIsFullscreen(false);
    } else {
      const requestFn =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen;

      if (typeof requestFn === "function") {
        requestFn.call(el).catch(() => {
          setIsFullscreen(true);
        });
      } else {
        setIsFullscreen(true);
      }
    }
  };

  if (!tmdbId || !/^\d+$/.test(tmdbId)) {
    return (
      <div className="cine-stream-empty">
        <Film size={36} />
        <p>This title does not have a valid TMDB ID for playback.</p>
      </div>
    );
  }

  const embedUrl = activeServer.id === "legacy"
    ? legacySubServer.getUrl(tmdbId, isTv, currSeason, currEpisode)
    : activeServer.id === "quantum"
    ? quantumSubServer.getUrl(tmdbId, isTv, currSeason, currEpisode)
    : activeServer.id === "animeembed"
    ? animeEmbedSubServer.getUrl(anilistId || "21701", currEpisode)
    : activeServer.id === "framex"
    ? framexSubServer.getUrl(tmdbId, isTv, currSeason, currEpisode)
    : activeServer.getUrl(
        tmdbId,
        isTv,
        currSeason,
        currEpisode,
        serverStartTime,
        resolvedImdbId ? { ...media, imdbId: resolvedImdbId } : media,
        anilistId
      );

  return (
    <div className="cine-stream-container">
      <div className="cine-stream-layout">
        {/* VIDEO PLAYER SCREEN */}
        <div className="cine-stream-screen-col">
          <div
            ref={screenBoxRef}
            className={`cine-screen-box ${isChanging ? "switching" : ""} ${isFullscreen ? "is-fullscreen" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setIsDraggingFile(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              if (e.dataTransfer?.files?.[0]) {
                handleSubtitleFile(e.dataTransfer.files[0]);
              }
            }}
          >
            {/* DRAG & DROP HUD INDICATOR */}
            {isDraggingFile && (
              <div className="cine-drag-drop-hud">
                <Upload size={44} className="drag-icon-pulse" />
                <h4>Drop Subtitle File (.srt / .vtt) Here</h4>
                <p>Will load and synchronize over your stream immediately</p>
              </div>
            )}

            {/* CINEMATIC SUBTITLE TEXT OVERLAY (NO BACKGROUND BY DEFAULT) */}
            {subEnabled && activeSubtitleText && (
              <div className={`cine-custom-subtitles-overlay size-${subSize} pos-${subPosition}`}>
                <div className={`cine-sub-pill bg-${subBg}`}>
                  {activeSubtitleText.split("\n").map((line, idx) => (
                    <span
                      key={idx}
                      className="cine-sub-line"
                      style={{ color: subColor }}
                    >
                      {line}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* AUTO-NEXT EPISODE COUNTDOWN OVERLAY */}
            {autoNextCountdown !== null && nextUpTarget && (
              <div className="cine-upnext-countdown" role="dialog" aria-label="Up Next Countdown">
                <div className="cine-upnext-countdown-meta">
                  <span className="cine-upnext-eyebrow">UP NEXT IN {autoNextCountdown}S</span>
                  <h4>
                    S{nextUpTarget.season} · E{nextUpTarget.episode} — {nextUpTarget.title}
                  </h4>
                </div>
                <div className="cine-upnext-countdown-actions">
                  <button
                    type="button"
                    className="cine-upnext-play-btn"
                    onClick={handlePlayNextUp}
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Play Now</span>
                  </button>
                  <button
                    type="button"
                    className="cine-upnext-cancel-btn"
                    onClick={() => setAutoNextCountdown(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <iframe
              key={`${activeServer.id}-${activeServer.id === "legacy" ? legacySubServer.id : activeServer.id === "quantum" ? quantumSubServer.id : activeServer.id === "animeembed" ? `${animeEmbedSubServer.id}-${anilistId}` : ""}-${reloadKey}-${tmdbId}-${isTv ? `${currSeason}-${currEpisode}` : "movie"}`}
              ref={iframeRef}
              className="cine-stream-iframe"
              src={embedUrl}
              title={`Cinema Stream - ${activeServer.name} (${media?.title || "Movie"})`}
              allow="autoplay *; encrypted-media *; picture-in-picture *; presentation *; fullscreen *; display-capture *; accelerometer *; gyroscope *"
              allowFullScreen={true}
              webkitallowfullscreen="true"
              mozallowfullscreen="true"
              referrerPolicy="origin-when-cross-origin"
            />
          </div>

          {/* PLAYBACK QUICK BAR: EPISODE PROGRESS, START OVER & AUTOMATIC NEXT-EPISODE */}
          <div className="cine-upnext-bar" role="region" aria-label="Playback controls">
            <div className="cine-upnext-bar-info">
              {isTv ? (
                <>
                  <span className="cine-upnext-pill">
                    S{currSeason}:E{currEpisode}
                  </span>
                  <span className="cine-upnext-ep-title">{currentEpTitle}</span>
                </>
              ) : (
                <>
                  <span className="cine-upnext-pill">NOW PLAYING</span>
                  <span className="cine-upnext-ep-title">{media?.title || "Movie"}</span>
                </>
              )}
            </div>

            <div className="cine-upnext-bar-actions">
              <button
                type="button"
                className="cine-player-control-btn"
                onClick={handleStartOverPlayer}
                title="Restart from 0:00"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Start Over</span>
              </button>

              {isTv && nextUpTarget && (
                <>
                  <button
                    type="button"
                    className={`cine-player-control-btn ${autoNextEnabled ? "is-active" : ""}`}
                    onClick={handleToggleAutoNext}
                    aria-pressed={autoNextEnabled}
                    title="Toggle automatic next-episode countdown"
                  >
                    <Zap size={13} aria-hidden="true" />
                    <span>Auto-Next: {autoNextEnabled ? "On" : "Off"}</span>
                  </button>

                  <button
                    type="button"
                    className="cine-upnext-bar-btn"
                    onClick={handlePlayNextUp}
                    title={`Play S${nextUpTarget.season}:E${nextUpTarget.episode}`}
                  >
                    <SkipForward size={14} aria-hidden="true" />
                    <span>Next S{nextUpTarget.season}:E{nextUpTarget.episode}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT-SIDE SERVER BOX */}
        <aside className="cine-server-sidebox" aria-label="Available Streaming Servers">
          <div className="cine-sidebox-header">
            <div className="cine-sidebox-title-wrap">
              <Server size={14} className="cine-sidebox-icon" />
              <span className="cine-sidebox-title">Servers</span>
            </div>
            <span className="cine-sidebox-count">{STREAM_SERVERS.length} Online</span>
          </div>

          <div className="cine-sidebox-list" role="tablist">
            {STREAM_SERVERS.slice(serverPage * 8, (serverPage + 1) * 8).map((server, index) => {
              const globalIndex = serverPage * 8 + index;
              const isActive = server.id === activeServer.id;
              const serverNum = String(globalIndex + 1).padStart(2, "0");
              return (
                <div
                  key={server.id}
                  className={`cine-server-card ${isActive ? "active" : ""}`}
                  onClick={() => handleSelectServer(server)}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectServer(server);
                    }
                  }}
                >
                  <div className="cine-server-card-main">
                    <div className="cine-server-card-left">
                      <span className="cine-server-num">{serverNum}</span>
                      <div className="cine-server-card-info">
                        <span className="cine-server-name">Server {globalIndex + 1}</span>
                        <span className="cine-server-quality">{server.quality}</span>
                      </div>
                    </div>

                    <div className="cine-server-card-right">
                      {isActive ? (
                        <div className="cine-server-active-indicator">
                          <span className="cine-pulse-dot" />
                          <span className="cine-active-label">Active</span>
                        </div>
                      ) : (
                        <span className="cine-server-badge">{server.badge || "Mirror"}</span>
                      )}
                    </div>
                  </div>

                  {/* If AnimeEmbed Server (Server 3), provide quick Sub / Dub switches */}
                  {server.id === "animeembed" && isActive && (
                    <div
                      className="cine-server-subtracks"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className={`cine-subtrack-chip ${animeEmbedSubServer.id === "sub" ? "active" : ""}`}
                        onClick={() => {
                          const subSub = ANIMEEMBED_SUB_SERVERS[0];
                          setAnimeEmbedSubServer(subSub);
                          try { localStorage.setItem(STORAGE_KEYS.ANIME_SUB, subSub.id); } catch {}
                          setReloadKey((prev) => prev + 1);
                        }}
                      >
                        Sub
                      </button>
                      <button
                        type="button"
                        className={`cine-subtrack-chip ${animeEmbedSubServer.id === "dub" ? "active" : ""}`}
                        onClick={() => {
                          const dubSub = ANIMEEMBED_SUB_SERVERS[1];
                          setAnimeEmbedSubServer(dubSub);
                          try { localStorage.setItem(STORAGE_KEYS.ANIME_SUB, dubSub.id); } catch {}
                          setReloadKey((prev) => prev + 1);
                        }}
                      >
                        Dub
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="cine-sidebox-footer">
            <div className="cine-sidebox-pager">
              <span className="cine-sidebox-page-info">
                Servers {serverPage * 8 + 1}–{Math.min((serverPage + 1) * 8, STREAM_SERVERS.length)} of {STREAM_SERVERS.length}
              </span>
              <div className="cine-sidebox-pager-btns">
                {serverPage > 0 && (
                  <button
                    type="button"
                    className="cine-sidebox-page-btn"
                    onClick={() => setServerPage((p) => Math.max(0, p - 1))}
                    aria-label="Previous 8 servers"
                  >
                    <ChevronLeft size={14} />
                    <span>Prev 8</span>
                  </button>
                )}
                {(serverPage + 1) * 8 < STREAM_SERVERS.length && (
                  <button
                    type="button"
                    className="cine-sidebox-page-btn primary"
                    onClick={() => setServerPage((p) => p + 1)}
                    aria-label="Next 8 servers"
                  >
                    <span>Next 8</span>
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* SERIES EPISODES & SEASONS NAVIGATION CONTAINER (BEFORE MORE LIKE THIS) */}
      {isTv && (
        <section className="cine-series-nav-container">
          <div className="cine-series-nav-header">
            <div className="cine-series-nav-title-group">
              <span className="cine-series-nav-eyebrow">
                <Tv size={14} /> Series Episodes
              </span>
              <h3 className="cine-series-nav-title">
                {media?.title || "Series"} · {currentSeasonObj?.name || `Season ${currSeason}`}
              </h3>
            </div>

            {/* BUTTONS TO SELECT SEASON */}
            <div className="cine-season-buttons-row" role="tablist" aria-label="Select Season">
              {seasonList.map((s) => {
                const isActive = Number(s.season_number) === Number(currSeason);
                return (
                  <button
                    key={s.id || s.season_number}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSeasonSelect(s.season_number)}
                    className={`cine-season-pill-btn ${isActive ? "active" : ""}`}
                  >
                    <span>{s.name || `Season ${s.season_number}`}</span>
                    {s.episode_count ? <span className="season-ep-count">({s.episode_count})</span> : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* EPISODE CARDS GRID */}
          <div className="cine-episodes-cards-grid">
            {episodeList.map((ep) => {
              const epNum = Number(ep.episodeNumber ?? ep.episode_number ?? 1);
              const isCurrent = epNum === Number(currEpisode);
              const stillUrl = ep.still || ep.still_path || media?.backdrop || media?.poster;
              return (
                <article
                  key={ep.id || `ep-player-${epNum}`}
                  className={`cine-player-episode-card ${isCurrent ? "active-episode" : ""}`}
                  onClick={() => handleEpisodeSelect(epNum)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Play Episode ${epNum}: ${ep.name || `Episode ${epNum}`}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleEpisodeSelect(epNum);
                    }
                  }}
                >
                  <div className="cine-ep-thumb-wrap">
                    {stillUrl ? (
                      <img
                        src={stillUrl}
                        alt={ep.name || `Episode ${epNum}`}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = media?.poster || "";
                        }}
                      />
                    ) : (
                      <div className="cine-ep-thumb-fallback">
                        <Film size={26} />
                      </div>
                    )}
                    <div className="cine-ep-play-overlay">
                      <Play size={22} fill="#ffffff" />
                    </div>
                    <span className="cine-ep-num-badge">
                      EP {String(epNum).padStart(2, "0")}
                    </span>
                    {isCurrent && (
                      <span className="cine-ep-now-playing-badge">NOW PLAYING</span>
                    )}
                  </div>

                  <div className="cine-ep-details">
                    <div className="cine-ep-title-row">
                      <h4 className="cine-ep-title">
                        {epNum}. {ep.name || `Episode ${epNum}`}
                      </h4>
                      {ep.runtime > 0 && (
                        <span className="cine-ep-runtime">
                          <Clock size={12} />
                          {ep.runtime}m
                        </span>
                      )}
                    </div>
                    <p className="cine-ep-overview">
                      {ep.overview || "No episode summary available."}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* AUDIO & SUBTITLES HELPER MODAL */}
      {showAudioSubModal && (
        <div
          className="cine-audiosub-modal-backdrop"
          onClick={() => setShowAudioSubModal(false)}
        >
          <div
            className="cine-audiosub-modal glass-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="audiosub-modal-title"
          >
            <div className="cine-audiosub-header">
              <div className="cine-audiosub-title-row">
                <Languages size={18} className="audiosub-header-icon" />
                <h3 id="audiosub-modal-title">Audio & Subtitles Assistant</h3>
              </div>
              <button
                type="button"
                className="cine-audiosub-close-btn"
                onClick={() => setShowAudioSubModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="cine-audiosub-nav">
              <button
                type="button"
                className={`cine-audiosub-tab-btn ${audioSubTab === "customSub" ? "active" : ""}`}
                onClick={() => setAudioSubTab("customSub")}
              >
                <Upload size={14} />
                <span>Upload (.srt/.vtt)</span>
              </button>
              <button
                type="button"
                className={`cine-audiosub-tab-btn ${audioSubTab === "subtitles" ? "active" : ""}`}
                onClick={() => setAudioSubTab("subtitles")}
              >
                <Captions size={14} />
                <span>Subtitle Settings</span>
              </button>
              <button
                type="button"
                className={`cine-audiosub-tab-btn ${audioSubTab === "audio" ? "active" : ""}`}
                onClick={() => setAudioSubTab("audio")}
              >
                <Volume2 size={14} />
                <span>Change Audio Track</span>
              </button>
            </div>

            <div className="cine-audiosub-body">
              {audioSubTab === "customSub" && (
                <div className="cine-custom-sub-panel">
                  {/* Hidden file input */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".srt,.vtt,.txt"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleSubtitleFile(e.target.files[0]);
                      }
                    }}
                  />

                  {customCues.length === 0 ? (
                    <>
                      <div
                        className="cine-sub-uploader-box"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={32} />
                        <h4>Load .srt or .vtt Subtitles</h4>
                        <p>Click to browse your device or drag &amp; drop any subtitle file directly onto the player</p>
                      </div>

                      <div className="cine-info-callout" style={{ marginTop: "14px" }}>
                        <strong>Subtitles missing or out of sync on Season 2?</strong>
                        <p>
                          Download free, verified subtitles for <strong>{media?.title || "this title"} {isTv ? `(Season ${currSeason})` : ""}</strong> with 1 click, then select the downloaded file above:
                        </p>
                        <div className="cine-sub-search-links">
                          <a
                            href={`https://www.opensubtitles.org/en/search/sublanguageid-all/moviename-${encodeURIComponent(media?.title || "")}+season+${currSeason}`}
                            target="_blank"
                            rel="noreferrer"
                            className="cine-sub-search-btn"
                          >
                            <Search size={13} />
                            <span>Search OpenSubtitles</span>
                            <ExternalLink size={12} />
                          </a>
                          <a
                            href={`https://subdl.com/search/${encodeURIComponent(media?.title || "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="cine-sub-search-btn"
                          >
                            <Search size={13} />
                            <span>Search SubDL</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Active Subtitle Info Card */}
                      <div className="cine-sub-meta-card">
                        <div className="cine-sub-meta-info">
                          <FileText size={24} style={{ color: "#ffffff", flexShrink: 0 }} />
                          <div className="cine-sub-meta-texts">
                            <span className="cine-sub-meta-title" title={customSubName}>
                              {customSubName}
                            </span>
                            <span className="cine-sub-meta-details">
                              {customCues.length} dialogue lines loaded · Displaying over stream
                            </span>
                          </div>
                        </div>

                        <div className="cine-sub-actions-row">
                          <button
                            type="button"
                            className="cine-sub-btn-pill"
                            onClick={() => setSubEnabled(!subEnabled)}
                          >
                            <Check size={12} />
                            <span>{subEnabled ? "Visible" : "Hidden"}</span>
                          </button>
                          <button
                            type="button"
                            className="cine-sub-btn-pill"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Upload size={12} />
                            <span>Replace</span>
                          </button>
                          <button
                            type="button"
                            className="cine-sub-btn-pill danger"
                            onClick={handleClearSubtitles}
                            title="Remove subtitle file"
                          >
                            <Trash2 size={12} />
                            <span>Clear</span>
                          </button>
                        </div>
                      </div>

                      {/* Timing Offset Controller */}
                      <div className="cine-sub-adjuster-card">
                        <div className="cine-adjuster-row">
                          <div className="cine-adjuster-label">
                            <strong>Subtitle Sync Offset</strong>
                            <span>Fix subtitles appearing too early or late</span>
                          </div>
                          <div className="cine-offset-btn-group">
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => handleOffsetChange(-2.0)}
                              title="Speed up by 2 seconds"
                            >
                              -2s
                            </button>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => handleOffsetChange(-0.5)}
                              title="Speed up by 0.5 seconds"
                            >
                              -0.5s
                            </button>
                            <span className="cine-offset-current-val">
                              {subOffset > 0 ? `+${subOffset.toFixed(1)}s` : `${subOffset.toFixed(1)}s`}
                            </span>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => handleOffsetChange(0.5)}
                              title="Delay by 0.5 seconds"
                            >
                              +0.5s
                            </button>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => handleOffsetChange(2.0)}
                              title="Delay by 2 seconds"
                            >
                              +2s
                            </button>
                            {subOffset !== 0 && (
                              <button
                                type="button"
                                className="cine-offset-step-btn"
                                onClick={() => setSubOffset(0.0)}
                                title="Reset timing offset"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Font Size Selector */}
                        <div className="cine-adjuster-row" style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "12px" }}>
                          <div className="cine-adjuster-label">
                            <strong>Subtitle Font Size</strong>
                            <span>Change text size on video</span>
                          </div>
                          <div className="cine-offset-btn-group">
                            {["normal", "large", "xlarge"].map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                className={`cine-offset-step-btn ${subSize === sz ? "active" : ""}`}
                                onClick={() => setSubSize(sz)}
                                style={{
                                  background: subSize === sz ? "rgba(255,255,255,0.25)" : undefined,
                                  borderColor: subSize === sz ? "#ffffff" : undefined,
                                }}
                              >
                                {sz === "normal" ? "Normal" : sz === "large" ? "Large" : "Extra Large"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Playback time status */}
                        <div className="cine-adjuster-row" style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "12px" }}>
                          <div className="cine-adjuster-label">
                            <strong>Current Video Timestamp</strong>
                            <span>Subtitle clock: {formatSeconds(currentPlayTime)}</span>
                          </div>
                          <div className="cine-offset-btn-group">
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => setCurrentPlayTime((p) => Math.max(0, p - 5))}
                            >
                              -5s
                            </button>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => setCurrentPlayTime((p) => Math.max(0, p - 1))}
                            >
                              -1s
                            </button>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => setCurrentPlayTime((p) => p + 1)}
                            >
                              +1s
                            </button>
                            <button
                              type="button"
                              className="cine-offset-step-btn"
                              onClick={() => setCurrentPlayTime((p) => p + 5)}
                            >
                              +5s
                            </button>
                          </div>
                        </div>
                      </div>

                      {activeServer.id !== "vidrift" && (
                        <div className="cine-info-callout">
                          <strong>Want ultra-fast playback with direct download support?</strong>
                          <p>
                            Server 1 provides high-speed multi-quality streams with zero buffering and integrated downloading.
                          </p>
                          <button
                            type="button"
                            className="cine-sub-btn-pill"
                            style={{ marginTop: "8px" }}
                            onClick={() => {
                              const s = STREAM_SERVERS.find((srv) => srv.id === "vidrift");
                              if (s) {
                                handleSelectServer(s);
                                setShowAudioSubModal(false);
                              }
                            }}
                          >
                            <Sparkles size={12} />
                            <span>Switch to Server 1 (#1 Fast Stream)</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {audioSubTab === "subtitles" ? (
                <div className="cine-sub-panel">
                  {/* SUBTITLE CUSTOMIZATION & LIVE PREVIEW CARD */}
                  <section className="cine-sub-customizer-card" aria-label="Subtitle Customization">
                    <div className="cine-sub-customizer-title">
                      <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                        <Sliders size={14} />
                        <span>Subtitle Style & Customization</span>
                      </div>
                      {customCues.length > 0 && (
                        <button
                          type="button"
                          className="cine-offset-step-btn"
                          style={{
                            fontSize: "11px",
                            padding: "3px 10px",
                            background: subEnabled ? "rgba(73,152,132,.25)" : "rgba(255,255,255,0.06)",
                            borderColor: subEnabled ? "#baffec" : "rgba(255,255,255,0.2)",
                            color: subEnabled ? "#baffec" : "rgba(255,255,255,0.6)"
                          }}
                          onClick={() => setSubEnabled((prev) => !prev)}
                        >
                          {subEnabled ? "Subtitles: ON" : "Subtitles: OFF"}
                        </button>
                      )}
                    </div>

                    {/* LIVE PREVIEW OF CUSTOMIZED SUBTITLE */}
                    <div className="cine-sub-live-preview">
                      <span className="cine-sub-live-preview-badge">Live Style Preview</span>
                      <div className={`cine-sub-pill bg-${subBg}`}>
                        <span
                          className="cine-sub-line"
                          style={{ color: subColor }}
                        >
                          I'm going to make him an offer he can't refuse.
                        </span>
                      </div>
                    </div>

                    <div className="cine-sub-customizer-grid">
                      {/* Background Style */}
                      <div className="cine-sub-option-group">
                        <span className="cine-sub-option-label">Background Style</span>
                        <div className="cine-sub-chips-row">
                          {[
                            { id: "none", label: "No Background (Default)" },
                            { id: "glass", label: "Glass Blur" },
                            { id: "solid", label: "Dark Box" },
                          ].map((bg) => (
                            <button
                              key={bg.id}
                              type="button"
                              className={`cine-sub-chip ${subBg === bg.id ? "active" : ""}`}
                              onClick={() => updateSubBg(bg.id)}
                            >
                              {bg.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Text Color */}
                      <div className="cine-sub-option-group">
                        <span className="cine-sub-option-label">Text Color</span>
                        <div className="cine-sub-chips-row">
                          {[
                            { hex: "#ffffff", label: "White" },
                            { hex: "#ffeb3b", label: "Yellow" },
                            { hex: "#00e5ff", label: "Cyan" },
                            { hex: "#69f0ae", label: "Green" },
                          ].map((col) => (
                            <button
                              key={col.hex}
                              type="button"
                              className={`cine-sub-chip ${subColor === col.hex ? "active" : ""}`}
                              onClick={() => updateSubColor(col.hex)}
                            >
                              <span className="cine-color-swatch" style={{ background: col.hex }} />
                              <span>{col.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Font Size */}
                      <div className="cine-sub-option-group">
                        <span className="cine-sub-option-label">Font Size</span>
                        <div className="cine-sub-chips-row">
                          {[
                            { id: "small", label: "Small" },
                            { id: "normal", label: "Normal (Default)" },
                            { id: "large", label: "Large" },
                            { id: "xlarge", label: "Extra Large" },
                          ].map((sz) => (
                            <button
                              key={sz.id}
                              type="button"
                              className={`cine-sub-chip ${subSize === sz.id ? "active" : ""}`}
                              onClick={() => updateSubSize(sz.id)}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Screen Position */}
                      <div className="cine-sub-option-group">
                        <span className="cine-sub-option-label">Screen Position</span>
                        <div className="cine-sub-chips-row">
                          {[
                            { id: "bottom", label: "Bottom (Default)" },
                            { id: "middle", label: "Center" },
                            { id: "top", label: "Top" },
                          ].map((pos) => (
                            <button
                              key={pos.id}
                              type="button"
                              className={`cine-sub-chip ${subPosition === pos.id ? "active" : ""}`}
                              onClick={() => updateSubPosition(pos.id)}
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Timing Adjustment */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "10px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <strong style={{ fontSize: "12px", color: "#e0ecea" }}>Timing Synchronization</strong>
                        <span style={{ fontSize: "10px", color: "rgba(220,236,233,0.6)" }}>
                          Current Offset: {subOffset > 0 ? `+${subOffset.toFixed(1)}s` : `${subOffset.toFixed(1)}s`}
                        </span>
                      </div>
                      <div className="cine-offset-btn-group">
                        <button type="button" className="cine-offset-step-btn" onClick={() => handleOffsetChange(-1.0)} title="Speed up by 1 second">-1s</button>
                        <button type="button" className="cine-offset-step-btn" onClick={() => handleOffsetChange(-0.5)} title="Speed up by 0.5s">-0.5s</button>
                        <button type="button" className="cine-offset-step-btn" onClick={() => handleOffsetChange(0.5)} title="Delay by 0.5s">+0.5s</button>
                        <button type="button" className="cine-offset-step-btn" onClick={() => handleOffsetChange(1.0)} title="Delay by 1s">+1s</button>
                        {subOffset !== 0 && (
                          <button type="button" className="cine-offset-step-btn" onClick={() => setSubOffset(0.0)} title="Reset offset">Reset</button>
                        )}
                      </div>
                    </div>
                  </section>


                  <div className="cine-info-callout">
                    <strong>Why do subtitles appear before the words are said?</strong>
                    <p>
                      Movies are released in multiple editions (Theatrical cuts with long 15-second studio logos vs Digital Web cuts starting at 2 seconds). If a theatrical subtitle track is loaded on a Web rip, the text runs 5–10 seconds ahead of speech.
                    </p>
                  </div>

                  <div className="cine-steps-list">
                    <div className="cine-step-item">
                      <span className="step-num">1</span>
                      <div className="step-content">
                        <h4>Switch to Alternative Subtitle Track (Quickest)</h4>
                        <p>
                          Inside the video player's bottom control bar, click the <strong>CC (Subtitles)</strong> icon. Most movies include multiple English tracks: <strong>English (1)</strong>, <strong>English (2)</strong>, and <strong>English (SDH)</strong>. Switching to track 2 or 3 usually selects the perfectly synchronized track!
                        </p>
                      </div>
                    </div>

                    <div className="cine-step-item">
                      <span className="step-num">2</span>
                      <div className="step-content">
                        <h4>Adjust Subtitle Delay / Timing Offset</h4>
                        <p>
                          Inside the player controls, click the <strong>Gear (Settings)</strong> icon &rarr; look for <strong>Subtitle Offset / Timing</strong> &rarr; add <strong>+1.0s, +2.0s</strong> to delay the text so it matches the voices precisely.
                        </p>
                      </div>
                    </div>

                    <div className="cine-step-item">
                      <span className="step-num">3</span>
                      <div className="step-content">
                        <h4>Switch to an Auto-Synced Mirror Server</h4>
                        <p>
                          Different servers scrape independent subtitle databases (SubDL &amp; OpenSubtitles) with pre-calibrated timings. Click to switch instantly:
                        </p>
                        <div className="cine-quick-servers">
                          {STREAM_SERVERS.filter((s) => ["vidrift", "eclipse", "quantum", "animeembed", "framex", "ronin", "pulse", "legacy"].includes(s.id)).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              className={`cine-quick-server-btn ${activeServer.id === s.id ? "current" : ""}`}
                              onClick={() => {
                                handleSelectServer(s);
                                setShowAudioSubModal(false);
                              }}
                            >
                              <div className="s-info">
                                <span className="s-name">{s.name}</span>
                                <span className="s-badge">
                                  {s.id === "vidrift"
                                    ? "Fast CDN + Direct Download"
                                    : s.id === "framex"
                                    ? "Multi-Subtitles HLS"
                                    : s.id === "ronin"
                                    ? "Anime & Asian Soft Subtitles"
                                    : s.id === "pulse"
                                    ? "Cloud Mirror Sync"
                                    : s.id === "quantum"
                                    ? "Auto-Skip / Subtitles"
                                    : s.id === "eclipse"
                                    ? "Ultra-Fast CDN Stream"
                                    : s.id === "animeembed"
                                    ? "Anime Sub / Dub Stream"
                                    : "Deep Catalog Subtitles"}
                                </span>
                              </div>
                              {activeServer.id === s.id ? (
                                <span className="s-status active-status"><Check size={12} /> Active</span>
                              ) : (
                                <span className="s-status switch-status">Switch &rarr;</span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="cine-audio-panel">
                  <div className="cine-info-callout">
                    <strong>How to Change Audio Language &amp; Dubs:</strong>
                    <p>
                      When movies and web series have dual-audio or multi-language audio tracks available (e.g., English, Hindi, Spanish, French, Japanese, or Original Audio), you can switch tracks inside the player controls or choose our dedicated Multi-Audio servers.
                    </p>
                  </div>

                  <div className="cine-steps-list">
                    <div className="cine-step-item">
                      <span className="step-num">1</span>
                      <div className="step-content">
                        <h4>Select Audio Track in Player Controls</h4>
                        <p>
                          Inside the bottom control bar of the video player, click the <strong>Gear (Settings)</strong> icon or the <strong>Speaker / Audio Track</strong> icon &rarr; select <strong>Audio Track / Language</strong> &rarr; pick your desired audio feed.
                        </p>
                      </div>
                    </div>

                    <div className="cine-step-item">
                      <span className="step-num">2</span>
                      <div className="step-content">
                        <h4>Best Multi-Audio &amp; Dubbed Servers (Click to Switch)</h4>
                        <p>
                          These servers specifically index and stream multi-language master feeds with dual-audio and international dubs:
                        </p>
                        <div className="cine-quick-servers">
                          {STREAM_SERVERS.filter((s) => ["vidrift", "eclipse", "quantum", "framex", "ronin", "pulse", "legacy", "animeembed"].includes(s.id)).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              className={`cine-quick-server-btn ${activeServer.id === s.id ? "current" : ""}`}
                              onClick={() => {
                                handleSelectServer(s);
                                setShowAudioSubModal(false);
                              }}
                            >
                              <div className="s-info">
                                <span className="s-name">{s.name}</span>
                                <span className="s-badge">
                                  {s.id === "vidrift"
                                    ? "Multi-Audio / Direct Download"
                                    : s.id === "framex"
                                    ? "Archer Multi-Audio & 4K UHD"
                                    : s.id === "ronin"
                                    ? "Anime Japanese Audio & Dubs"
                                    : s.id === "pulse"
                                    ? "Cloud Stream Sync"
                                    : s.id === "quantum"
                                    ? "Multi-Audio / Auto-Skip"
                                    : s.id === "eclipse"
                                    ? "Ultra-Fast Full HD"
                                    : s.id === "animeembed"
                                    ? "Anime Japanese & English Dub"
                                    : "Classic Stereo Master"}
                                </span>
                              </div>
                              {activeServer.id === s.id ? (
                                <span className="s-status active-status"><Check size={12} /> Active</span>
                              ) : (
                                <span className="s-status switch-status">Switch &rarr;</span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CineStreamPlayer;
