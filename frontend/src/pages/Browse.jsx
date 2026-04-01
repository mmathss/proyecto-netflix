import React, { useState, useEffect } from 'react';
import { Shield, Film, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';
import Hero from '../components/Hero';
import MovieRow from '../components/MovieRow';
import VideoPlayer from '../components/VideoPlayer';
import VideoCard from '../components/VideoCard';
import Admin from './Admin';
import apiClient from '../api/client';

const Browse = () => {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [currentTab, setCurrentTab] = useState('home');
  const [hoveredMovie, setHoveredMovie] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [myList, setMyList] = useState([]);

  // La película destacada en el Hero es la hovereada, o el primer video
  const featuredMovie = hoveredMovie || catalog[0];

  // Lógica de Búsqueda con Debounce (300ms)
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const { data } = await apiClient.get(`/catalog/search?q=${searchQuery}`);
        setSearchResults(data);
      } catch (err) {
        console.error('Error al realizar búsqueda:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const [catalogRes, myListRes] = await Promise.all([
          apiClient.get('/catalog/catalog'),
          apiClient.get('/catalog/my-list')
        ]);
        setCatalog(catalogRes.data);
        setMyList(myListRes.data);
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCatalog();
  }, []);

  const handleToggleMyList = (video, isNowInList) => {
    if (isNowInList) {
      setMyList(prev => [...prev, video]);
    } else {
      setMyList(prev => prev.filter(v => v.id !== video.id));
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-netflix-dark">
      <div className="w-16 h-16 border-4 border-netflix-red border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <Layout onPageChange={setCurrentTab} currentPage={currentTab}>
      {playingVideo && (
        <VideoPlayer
          src={playingVideo.hls_url}
          title={playingVideo.title}
          onClose={() => setPlayingVideo(null)}
        />
      )}

      {currentTab === 'home' && catalog.length === 0 && (
        <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4 animate-in fade-in zoom-in duration-700">
          <div className="relative mb-8">
            <Film className="w-24 h-24 text-white/5" />
            <Shield className="w-10 h-10 text-netflix-red absolute bottom-0 right-0 animate-bounce" />
          </div>
          <h2 className="text-4xl font-bold mb-4 text-white">Tu catálogo está esperando</h2>
          <p className="text-netflix-gray max-w-lg mb-10 text-lg">
            No hemos encontrado videos procesados. Como administrador, puedes comenzar a poblar la plataforma ahora mismo.
          </p>
          {user?.role === 'admin' && (
            <button 
              onClick={() => setCurrentTab('admin')}
              className="bg-netflix-red text-white px-10 py-4 rounded-xl font-bold hover:bg-[#ff1e1e] transition-all hover:scale-105 active:scale-95 shadow-2xl shadow-netflix-red/20 flex items-center gap-3 text-lg"
            >
              <Shield className="w-6 h-6" /> Ir a Subir Videos
            </button>
          )}
        </div>
      )}

      {currentTab === 'home' && catalog.length > 0 && (
        <Hero
          movie={featuredMovie}
          onPlay={() => featuredMovie && setPlayingVideo(featuredMovie)}
        />
      )}

      <div className={`relative pb-24 z-20 ${currentTab === 'home' && catalog.length > 0 ? 'mt-0' : 'pt-16'}`}>
        {currentTab === 'home' && catalog.length > 0 && (
          <>
            <MovieRow 
              title="Tendencias de Hoy" 
              movies={catalog} 
              onSelectVideo={setPlayingVideo} 
              onHoverVideo={setHoveredMovie}
              onToggleMyList={handleToggleMyList}
              myList={myList}
            />
            <MovieRow 
              title="Recomendados para ti" 
              movies={[...catalog].reverse()} 
              onSelectVideo={setPlayingVideo}
              onHoverVideo={setHoveredMovie}
              onToggleMyList={handleToggleMyList}
              myList={myList}
            />
            <MovieRow 
              title="Series de TV" 
              movies={catalog.filter(v => v.material_type === 'Serie')} 
              onSelectVideo={setPlayingVideo}
              onHoverVideo={setHoveredMovie}
              onToggleMyList={handleToggleMyList}
              myList={myList}
            />
            <MovieRow 
              title="Peliculas" 
              movies={catalog.filter(v => v.material_type === 'Película')} 
              onSelectVideo={setPlayingVideo}
              onHoverVideo={setHoveredMovie}
              onToggleMyList={handleToggleMyList}
              myList={myList}
            />
          </>
        )}

        {currentTab === 'series' && (
          <MovieRow 
            title="Series de TV" 
            movies={catalog.filter(v => v.material_type === 'Serie')} 
            onSelectVideo={setPlayingVideo} 
            onHoverVideo={setHoveredMovie} 
            onToggleMyList={handleToggleMyList} 
            myList={myList} 
          />
        )}

        {currentTab === 'films' && (
          <MovieRow 
            title="Películas" 
            movies={catalog.filter(v => v.material_type === 'Película')} 
            onSelectVideo={setPlayingVideo} 
            onHoverVideo={setHoveredMovie} 
            onToggleMyList={handleToggleMyList} 
            myList={myList} 
          />
        )}

        {currentTab === 'search' && (
          <div className="px-12 pt-28">
            <div className="max-w-4xl mx-auto mb-16 text-center animate-in fade-in slide-in-from-top-4 duration-500">
              <p className="text-netflix-gray text-xs mb-3 uppercase tracking-widest font-bold">Buscar en Netflix Clone</p>
              <div className="relative group">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-netflix-gray group-focus-within:text-white transition-colors" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Títulos, personas, géneros..."
                  className="bg-zinc-900/80 backdrop-blur-md text-white pl-16 pr-8 py-5 w-full rounded-2xl border-2 border-white/5 focus:border-netflix-red/50 focus:outline-none text-xl transition-all shadow-2xl focus:scale-[1.02]"
                />
                {isSearching && (
                  <div className="absolute right-6 top-1/2 -translate-y-1/2">
                    <div className="w-5 h-5 border-2 border-netflix-red border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>
            </div>

            {searchQuery.trim() !== '' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                <h3 className="text-xl font-medium mb-8 text-netflix-gray">
                  {searchResults.length > 0 
                    ? `Resultados para "${searchQuery}"` 
                    : isSearching ? 'Buscando...' : `No encontramos coincidencias para "${searchQuery}"`}
                </h3>
                
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-2 gap-y-4 pb-40">
                  {searchResults.map((movie) => (
                    <div key={movie.id} className="relative aspect-video">
                      <VideoCard
                        video={movie}
                        onClick={() => setPlayingVideo(movie)}
                        onHover={setHoveredMovie}
                        isInList={myList.some(m => m.id === movie.id)}
                        onToggleMyList={handleToggleMyList}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {searchQuery.trim() === '' && (
              <div className="flex flex-col items-center justify-center py-20 text-netflix-gray/20">
                <Search className="w-32 h-32 mb-4" />
                <p className="text-xl font-medium">Comienza a escribir para buscar</p>
              </div>
            )}
          </div>
        )}

        {currentTab === 'mylist' && (
          <div className="px-12 pt-28">
            <h2 className="text-3xl font-bold mb-12 animate-in fade-in slide-in-from-left-4 duration-500">Mi Lista</h2>
            
            {myList.length > 0 ? (
               <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-2 gap-y-4 pb-40 animate-in fade-in slide-in-from-bottom-4 duration-700">
                {myList.map((movie) => (
                  <div key={movie.id} className="relative aspect-video">
                    <VideoCard
                      video={movie}
                      onClick={() => setPlayingVideo(movie)}
                      onHover={setHoveredMovie}
                      isInList={true}
                      onToggleMyList={handleToggleMyList}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-32 text-netflix-gray/40">
                <Film className="w-24 h-24 mb-6 opacity-20" />
                <p className="text-xl font-medium mb-2">Aún no has añadido nada a tu lista</p>
                <p className="text-netflix-gray text-sm">Las películas y series que guardes aparecerán aquí.</p>
                <button 
                  onClick={() => setCurrentTab('home')}
                  className="mt-8 px-8 py-3 bg-white text-black font-bold rounded hover:bg-white/80 transition-colors"
                >
                  Explorar catálogo
                </button>
              </div>
            )}
          </div>
        )}

        {currentTab === 'admin' && (
          <Admin />
        )}
      </div>
    </Layout>
  );
};

export default Browse;
