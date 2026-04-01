import React, { useState } from 'react';
import { Play, Check, ChevronDown, ThumbsUp } from 'lucide-react';
import apiClient from '../api/client';
import MovieChat from './MovieChat';

const VideoCard = ({ video, onClick, onHover, isFirst, isLast, isInList, onToggleMyList }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [liked, setLiked] = useState(false);
  const [inList, setInList] = useState(isInList || false);

  // Sincronizar estado local si cambia la prop
  React.useEffect(() => {
    setInList(isInList);
  }, [isInList]);

  const handleToggleMyList = async (e) => {
    e.stopPropagation();
    try {
      if (inList) {
        await apiClient.delete(`/catalog/my-list/${video.id}`);
      } else {
        await apiClient.post('/catalog/my-list', { videoId: video.id });
      }
      setInList(!inList);
      if (onToggleMyList) onToggleMyList(video, !inList);
    } catch (err) {
      console.error('Error updating My List:', err);
    }
  };

  const getHoverClasses = () => {
    if (!isHovered) return 'scale-100 z-0 h-full';
    
    let originClass = 'origin-top';
    if (isFirst) originClass = 'origin-top-left';
    if (isLast) originClass = 'origin-top-right';
    
    return `scale-105 z-[100] !rounded-md h-auto ${originClass}`;
  };

  const handleLike = async (e) => {
    e.stopPropagation();
    try {
      await apiClient.post('/social/like', { videoId: video.id });
      setLiked(true);
    } catch (err) {
      console.error('Error liking video:', err);
    }
  };

  return (
    <div 
      className="relative shrink-0 w-[250px] aspect-video cursor-pointer"
      onMouseEnter={() => { setIsHovered(true); onHover && onHover(video); }}
      onMouseLeave={() => { setIsHovered(false); onHover && onHover(null); }}
      onClick={onClick}
    >
      {/* Contenedor principal con escalado fluido */}
      <div 
        className={`absolute top-0 left-0 w-full bg-[#181818] rounded-md transition-all duration-400 ease-[cubic-bezier(0.33,1,0.68,1)] shadow-2xl video-card-hover ${getHoverClasses()}`}
        style={{
          boxShadow: isHovered ? '0 20px 40px rgba(0,0,0,0.9)' : 'none'
        }}
      >
        {/* Sección de Imagen */}
        <div className="relative aspect-video overflow-hidden rounded-t-md">
          <img 
            src={video.thumbnail_url} 
            alt={video.title} 
            className="w-full h-full object-cover"
          />
          {isHovered && (
            <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
               <span className="text-[10px] text-netflix-red/30 animate-pulse font-bold tracking-widest uppercase">PREVIEW</span>
            </div>
          )}
        </div>

        {/* Sección de Detalles con tipografía y botones mejorados */}
        <div 
          className={`p-4 bg-[#181818] rounded-b-md transition-all duration-300 ${isHovered ? 'opacity-100 block' : 'opacity-0 h-0 overflow-hidden'}`}
          style={{ transitionDelay: isHovered ? '100ms' : '0ms' }}
        >
          <div className="flex gap-2 mb-4 items-center">
            <button
              onClick={(e) => { e.stopPropagation(); onClick(); }}
              className="bg-white rounded-full p-2 hover:bg-white/80 transition-colors shadow-black"
            >
              <Play className="text-black fill-current w-4 h-4" />
            </button>
            <button 
              onClick={handleToggleMyList}
              className={`border-2 border-netflix-gray rounded-full p-2 hover:bg-white/10 transition-colors ${inList ? 'bg-white/10 border-white' : ''}`}
            >
              {inList ? <Check className="text-netflix-red w-4 h-4" /> : <Play className="text-white rotate-90 w-4 h-4" style={{ clipPath: 'polygon(50% 0%, 50% 100%, 100% 50%)' }} /> /* Simulación de + */}
              {/* Nota: Usaré un icono de más real si está disponible, sino el Check rojo indica "En Lista" */}
            </button>
            <button
              onClick={handleLike}
              className={`border-2 border-netflix-gray rounded-full p-2 hover:bg-white/10 transition-colors ${liked ? 'bg-white/20 border-white' : ''}`}
            >
              <ThumbsUp className={`w-4 h-4 ${liked ? 'text-blue-400 fill-current' : 'text-white'}`} />
            </button>
            <button className="border-2 border-netflix-gray rounded-full p-2 ml-auto hover:bg-white/10 transition-colors">
              <ChevronDown className="text-white w-4 h-4" />
            </button>
          </div>

          <h3 className="font-bold text-sm mb-2 truncate text-white uppercase tracking-tight">{video.title}</h3>
          <div className="flex items-center gap-3 text-xs text-netflix-gray">
            <span className="text-green-500 font-bold">98% coincidencial</span>
            <span className="border border-netflix-gray px-1.5 py-0.5 rounded-sm text-[10px] text-white">16+</span>
            <span className="font-medium text-white/70">HD / 4K</span>
          </div>

          {/* AI Movie Chat (Aparece en hover) */}
          {isHovered && <MovieChat movieId={video.id} />}
        </div>
      </div>
    </div>
  );
};

export default VideoCard;
