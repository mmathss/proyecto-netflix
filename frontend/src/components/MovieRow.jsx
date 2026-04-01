import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import VideoCard from './VideoCard';

const MovieRow = ({ title, movies, onSelectVideo, onHoverVideo, onToggleMyList, myList = [] }) => {
  const rowRef = useRef(null);
  const [isRowHovered, setIsRowHovered] = React.useState(false);

  const scroll = (direction) => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollTo = direction === 'left' ? scrollLeft - clientWidth : scrollLeft + clientWidth;
      rowRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
    }
  };

  return (
    <div 
      className={`mb-12 group/row relative px-12 transition-all duration-300 ${isRowHovered ? 'movie-row-active' : 'z-10'}`}
      onMouseEnter={() => setIsRowHovered(true)}
      onMouseLeave={() => setIsRowHovered(false)}
    >
      <h2 className="text-2xl font-bold mb-4 ml-2">{title}</h2>
      
      <div className="relative flex items-center group">
        <button 
          onClick={() => scroll('left')}
          className="absolute left-0 z-40 bg-black/40 h-full w-12 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
        >
          <ChevronLeft size={40} />
        </button>

        <div 
          ref={rowRef}
          className="flex gap-2 overflow-x-auto overflow-y-visible no-scrollbar scroll-smooth pt-6 pb-60 -mb-60 px-2 -mx-2"
        >
          {movies.map((movie, index) => (
            <VideoCard
              key={movie.id}
              video={movie}
              isFirst={index === 0}
              isLast={index === movies.length - 1}
              onClick={() => onSelectVideo(movie)}
              onHover={onHoverVideo}
              isInList={myList.some(m => m.id === movie.id)}
              onToggleMyList={onToggleMyList}
            />
          ))}
        </div>

        <button 
          onClick={() => scroll('right')}
          className="absolute right-0 z-40 bg-black/40 h-full w-12 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
        >
          <ChevronRight size={40} />
        </button>
      </div>
    </div>
  );
};

export default MovieRow;
