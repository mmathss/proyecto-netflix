import React, { useEffect, useRef, useState, useCallback } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

const VideoPlayer = ({ src, onClose, title }) => {
  const placeholderRef = useRef(null);
  const playerRef = useRef(null);
  const containerRef = useRef(null);
  const hideTimer = useRef(null);

  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  // Animación de entrada
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
  }, []);

  // Inicializar video.js
  useEffect(() => {
    if (!placeholderRef.current) return;

    const videoElement = document.createElement('video-js');
    videoElement.className = 'vjs-big-play-centered';
    placeholderRef.current.appendChild(videoElement);

    const player = videojs(videoElement, {
      autoplay: true,
      controls: false,
      preload: 'auto',
      sources: [{ src, type: 'application/x-mpegURL' }],
      html5: {
        vhs: {
          withCredentials: false
        }
      }
    }, () => {
      const token = localStorage.getItem('token');
      if (token) {
        // Método más robusto para interceptar peticiones en video.js/vhs
        const setAuthHeader = (opts) => {
          // Solo añadir el token si la petición es a nuestra API interna (clave de descifrado)
          // Esto evita que LocalStack (S3) rechace las peticiones de segmentos (.m3u8, .ts)
          if ((opts.uri || opts.url) && ((opts.uri || opts.url).includes(':3002') || (opts.uri || opts.url).includes('/api/v1/'))) {
            opts.headers = opts.headers || {};
            opts.headers.Authorization = `Bearer ${token}`;
          }
          return opts;
        };

        // Intentar aplicar a VHS si ya existe
        if (player.vhs) {
          player.vhs.xhr.beforeRequest = setAuthHeader;
        } else {
          // Si no, esperar a que el 'tech' esté listo
          player.on('ready', () => {
             if (player.tech() && player.tech().vhs) {
               player.tech().vhs.xhr.beforeRequest = setAuthHeader;
             }
          });
        }
      }
    });

    player.on('timeupdate', () => {
      const cur = player.currentTime() || 0;
      const dur = player.duration() || 0;
      setCurrentTime(cur);
      setDuration(dur);
      setProgress(dur > 0 ? (cur / dur) * 100 : 0);
    });
    player.on('play', () => setIsPlaying(true));
    player.on('pause', () => setIsPlaying(false));

    playerRef.current = player;

    return () => {
      if (player && !player.isDisposed()) {
        player.dispose();
        playerRef.current = null;
      }
    };
  }, [src]);

  // Auto-ocultar controles
  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowControls(false), 3500);
  }, []);

  useEffect(() => {
    resetHideTimer();
    return () => clearTimeout(hideTimer.current);
  }, [resetHideTimer]);

  const handleMouseMove = useCallback(() => resetHideTimer(), [resetHideTimer]);

  // Acciones
  const handleClose = () => {
    setClosing(true);
    setTimeout(onClose, 350);
  };

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    p.paused() ? p.play() : p.pause();
  };

  const handleSeek = (e) => {
    const p = playerRef.current;
    if (!p || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    p.currentTime(ratio * duration);
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    const next = !isMuted;
    p.muted(next);
    setIsMuted(next);
  };

  const handleVolume = (e) => {
    const v = parseFloat(e.target.value);
    const p = playerRef.current;
    if (p) p.volume(v);
    setVolume(v);
    setIsMuted(v === 0);
  };

  const skip = (secs) => {
    const p = playerRef.current;
    if (p) p.currentTime(Math.max(0, p.currentTime() + secs));
  };

  const fmt = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const ctrl = showControls ? 1 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onClick={togglePlay}
      className="fixed inset-0 z-[300] bg-black overflow-hidden"
      style={{
        opacity: closing ? 0 : visible ? 1 : 0,
        transform: closing ? 'scale(1.04)' : visible ? 'scale(1)' : 'scale(0.96)',
        transition: 'opacity 350ms ease, transform 350ms ease',
        cursor: showControls ? 'default' : 'none',
      }}
    >
      {/* Video ocupa TODO el espacio sin bordes */}
      <div
        ref={placeholderRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Gradiente superior */}
      <div
        className="absolute inset-x-0 top-0 h-36 pointer-events-none"
        style={{
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.88) 0%, transparent 100%)',
          opacity: ctrl,
          transition: 'opacity 0.4s ease',
        }}
      />

      {/* Header: botón volver + título */}
      <div
        className="absolute top-0 inset-x-0 flex items-center gap-4 px-8 pt-6 z-10"
        style={{
          opacity: ctrl,
          transform: showControls ? 'translateY(0)' : 'translateY(-14px)',
          transition: 'opacity 0.35s ease, transform 0.35s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleClose}
          className="group flex items-center gap-2 text-white/90 hover:text-white transition-colors"
        >
          <span className="flex items-center justify-center w-10 h-10 rounded-full border border-white/25 bg-black/50 backdrop-blur-sm group-hover:bg-white/20 group-hover:border-white/60 transition-all duration-200">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </span>
          <span className="font-semibold text-sm tracking-wide">Volver</span>
        </button>
        {title && (
          <span className="text-white font-bold text-lg ml-2 tracking-wide drop-shadow-lg">
            {title}
          </span>
        )}
      </div>

      {/* Gradiente inferior */}
      <div
        className="absolute inset-x-0 bottom-0 h-52 pointer-events-none"
        style={{
          background: 'linear-gradient(to top, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)',
          opacity: ctrl,
          transition: 'opacity 0.4s ease',
        }}
      />

      {/* Controles inferiores */}
      <div
        className="absolute bottom-0 inset-x-0 px-8 pb-7 z-10 select-none"
        style={{
          opacity: ctrl,
          transform: showControls ? 'translateY(0)' : 'translateY(18px)',
          transition: 'opacity 0.35s ease, transform 0.35s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de progreso */}
        <div
          className="group relative w-full h-[3px] bg-white/20 rounded-full cursor-pointer mb-5 hover:h-[5px] transition-all duration-150"
          onClick={handleSeek}
        >
          <div
            className="absolute left-0 top-0 h-full bg-[#E50914] rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 w-[14px] h-[14px] bg-[#E50914] rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ left: `calc(${progress}% - 7px)` }}
          />
        </div>

        {/* Fila de botones */}
        <div className="flex items-center gap-3">
          {/* Play/Pause */}
          <button
            onClick={togglePlay}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors text-white"
          >
            {isPlaying ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5,3 19,12 5,21" />
              </svg>
            )}
          </button>

          {/* Skip -10s */}
          <button
            onClick={() => skip(-10)}
            title="Retroceder 10s"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors text-white text-xs font-bold"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5V1L7 6l5 5V7a7 7 0 1 1-7 7h-2a9 9 0 1 0 9-9z"/>
            </svg>
          </button>

          {/* Skip +10s */}
          <button
            onClick={() => skip(10)}
            title="Adelantar 10s"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors text-white text-xs font-bold"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5V1l5 5-5 5V7a7 7 0 1 0 7 7h2a9 9 0 1 1-9-9z"/>
            </svg>
          </button>

          {/* Volumen */}
          <div className="flex items-center gap-2 group/vol">
            <button
              onClick={toggleMute}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors text-white"
            >
              {isMuted || volume === 0 ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                </svg>
              )}
            </button>
            <div className="w-0 group-hover/vol:w-24 overflow-hidden opacity-0 group-hover/vol:opacity-100 transition-all duration-200">
              <input
                type="range"
                min={0} max={1} step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolume}
                className="w-24 h-1 accent-white cursor-pointer"
              />
            </div>
          </div>

          {/* Tiempo */}
          <span className="text-white/75 text-sm font-medium tabular-nums ml-1">
            {fmt(currentTime)} <span className="text-white/35 mx-0.5">/</span> {fmt(duration)}
          </span>

          <div className="flex-1" />

          {/* Fullscreen */}
          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : containerRef.current?.requestFullscreen()
            }
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors text-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          </button>
        </div>
      </div>

      {/* Inyectar estilos de video.js para cubrir todo el espacio */}
      <style>{`
        .video-js {
          position: absolute !important;
          top: 0 !important; left: 0 !important;
          width: 100% !important;
          height: 100% !important;
          background: #000 !important;
        }
        .vjs-tech {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
          position: absolute !important;
          top: 0 !important; left: 0 !important;
        }
        .vjs-error-display, .vjs-loading-spinner { z-index: 5; }
      `}</style>
    </div>
  );
};

export default VideoPlayer;
