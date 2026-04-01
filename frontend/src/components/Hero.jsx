import React, { useState, useEffect } from 'react';
import { Play, Info } from 'lucide-react';

const Hero = ({ movie, onPlay }) => {
  const [displayed, setDisplayed] = useState(movie);
  const [next, setNext] = useState(null);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!movie) return;
    if (!displayed || movie.id === displayed.id) {
      setDisplayed(movie);
      return;
    }

    // Cross-fade: cargar la nueva imagen encima con opacity 0 → 1
    setNext(movie);
    setFading(false);

    // Dar un tick para que el elemento se monte antes de aplicar la transición
    const t1 = setTimeout(() => setFading(true), 30);
    // Cuando termine el fade, hacer swap
    const t2 = setTimeout(() => {
      setDisplayed(movie);
      setNext(null);
      setFading(false);
    }, 550);

    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [movie?.id]);

  if (!displayed) return null;

  const BG = ({ src, opacity = 1 }) => (
    <div
      className="absolute inset-0 bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: `url(${src})`,
        opacity,
        transition: 'opacity 0.5s ease',
      }}
    />
  );

  return (
    <div className="relative h-[85vh] w-full overflow-hidden">
      {/* Capa base (imagen actual) */}
      <BG src={displayed.thumbnail_url} opacity={next ? (fading ? 0 : 1) : 1} />

      {/* Capa superior (imagen nueva, hace fade-in) */}
      {next && <BG src={next.thumbnail_url} opacity={fading ? 1 : 0} />}

      {/* Gradiente izquierdo fuerte para legibilidad del texto */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent" />
      {/* Gradiente inferior para transición al contenido */}
      <div className="absolute inset-x-0 bottom-0 h-40 hero-gradient" />

      {/* Contenido: usa el movie actual (displayed) mientras dura el fade */}
      <div className="absolute bottom-28 left-12 max-w-lg z-10">
        <h1
          className="text-5xl font-black mb-4 uppercase tracking-tighter italic leading-tight"
          style={{ textShadow: '2px 2px 8px rgba(0,0,0,0.8)' }}
        >
          {displayed.title}
        </h1>
        <p
          className="text-base text-white/90 mb-8 line-clamp-3 leading-relaxed"
          style={{ textShadow: '1px 1px 4px rgba(0,0,0,0.9)' }}
        >
          {displayed.description}
        </p>

        <div className="flex gap-3 flex-wrap">
          <button
            onClick={onPlay}
            className="bg-white text-black px-7 py-3 rounded flex items-center gap-2 font-bold hover:bg-white/85 transition-all duration-200 active:scale-95"
          >
            <Play className="fill-current" size={20} />
            Reproducir
          </button>
          <button className="bg-white/20 backdrop-blur-sm text-white border border-white/30 px-7 py-3 rounded flex items-center gap-2 font-semibold hover:bg-white/30 transition-all duration-200 active:scale-95">
            <Info size={20} />
            Más Información
          </button>
        </div>
      </div>
    </div>
  );
};

export default Hero;
