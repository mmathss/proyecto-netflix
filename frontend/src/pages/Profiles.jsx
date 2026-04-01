import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

const AVATAR_OPTIONS = [
    { name: 'Azul', url: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png' },
    { name: 'Amarillo', url: 'https://mir-s3-cdn-cf.behance.net/project_modules/disp/bb3a8833850498.56ba69ac33f83.png' },
    { name: 'Rojo', url: 'https://mir-s3-cdn-cf.behance.net/project_modules/disp/20e3f233850498.56ba69ac3064e.png' },
    { name: 'Morado', url: 'https://mir-s3-cdn-cf.behance.net/project_modules/disp/bf6e4a33850498.56ba69ac3064f.png' },
    { name: 'Verde', url: 'https://mir-s3-cdn-cf.behance.net/project_modules/disp/84cabe33850498.56ba69ac2922a.png' }
];

const KIDS_AVATAR = 'https://upload.wikimedia.org/wikipedia/commons/1/19/Netflix_Kids_Icon.png';

const Profiles = () => {
    const { user, selectProfile, logout } = useAuth();
    const [profiles, setProfiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddForm, setShowAddForm] = useState(false);
    const [newName, setNewName] = useState('');
    const [isKids, setIsKids] = useState(false);
    const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0].url);
    const [previousAvatar, setPreviousAvatar] = useState(AVATAR_OPTIONS[0].url);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const fetchProfiles = async () => {
            try {
                const { data } = await apiClient.get('/auth/profiles');
                setProfiles(data);
            } catch (err) {
                console.error('Error fetching profiles:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchProfiles();
    }, []);

    const handleSelect = async (profileId) => {
        try {
            await selectProfile(profileId);
        } catch (err) {
            alert('Error al seleccionar perfil');
        }
    };

    const toggleKids = () => {
        const nextIsKids = !isKids;
        setIsKids(nextIsKids);
        
        if (nextIsKids) {
            setPreviousAvatar(selectedAvatar);
            setSelectedAvatar(KIDS_AVATAR);
        } else {
            setSelectedAvatar(previousAvatar || AVATAR_OPTIONS[0].url);
        }
    };

    const handleAddProfile = async (e) => {
        e.preventDefault();
        if (!newName.trim()) return;
        
        setSaving(true);
        try {
            const { data } = await apiClient.post('/auth/profiles', { 
                name: newName, 
                is_kids: isKids,
                avatar_url: selectedAvatar
            });
            setProfiles([...profiles, data]);
            setShowAddForm(false);
            setNewName('');
            setIsKids(false);
        } catch (err) {
            alert(err.response?.data?.error || 'Error al crear perfil');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return (
        <div className="min-h-screen bg-[#141414] flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#E50914]"></div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center text-white p-4">
            <h1 className="text-3xl md:text-5xl font-medium mb-8 animate-fade-in">¿Quién está viendo ahora?</h1>
            
            <div className="flex flex-wrap justify-center gap-6 md:gap-10 max-w-4xl">
                {profiles.map((profile) => (
                    <div 
                        key={profile.id}
                        className="group flex flex-col items-center cursor-pointer"
                        onClick={() => handleSelect(profile.id)}
                    >
                        <div className="relative">
                            <img 
                                src={profile.avatar_url || 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png'} 
                                alt={profile.name}
                                className="w-32 h-32 md:w-40 md:h-40 rounded object-cover border-2 border-transparent group-hover:border-white transition-all duration-200"
                            />
                            <div className="absolute inset-0 bg-black opacity-0 group-hover:opacity-10 transition-opacity rounded"></div>
                        </div>
                        <span className="mt-4 text-gray-400 group-hover:text-white text-lg md:text-xl transition-colors">
                            {profile.name}
                        </span>
                    </div>
                ))}

                {/* Botón Añadir Perfil (Funcional) */}
                {profiles.length < 5 && (
                    <div 
                        className="group flex flex-col items-center cursor-pointer"
                        onClick={() => setShowAddForm(true)}
                    >
                        <div className="w-32 h-32 md:w-40 md:h-40 flex items-center justify-center bg-transparent border-2 border-transparent group-hover:bg-gray-600 rounded transition-all duration-200">
                            <svg className="w-16 h-16 text-gray-500 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                            </svg>
                        </div>
                        <span className="mt-4 text-gray-400 group-hover:text-white text-lg md:text-xl">Añadir perfil</span>
                    </div>
                )}
            </div>

            {/* Modal Añadir Perfil */}
            {showAddForm && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
                    <div className="bg-[#141414] p-8 md:p-12 rounded-lg max-w-md w-full border border-white/10 shadow-2xl">
                        <h2 className="text-3xl font-medium mb-8">Añadir perfil</h2>
                        <p className="text-gray-400 mb-6">Añade un perfil para otra persona que vea Netflix.</p>
                        
                        <form onSubmit={handleAddProfile}>
                            <div className="flex items-center gap-4 mb-8">
                                <img 
                                    src={selectedAvatar} 
                                    alt="Avatar seleccionado" 
                                    className="w-20 h-20 rounded border-2 border-white shadow-lg"
                                />
                                <input 
                                    type="text"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="Nombre"
                                    autoFocus
                                    className="flex-1 bg-gray-700 text-white p-3 rounded outline-none focus:bg-gray-600 transition-colors"
                                    required
                                />
                            </div>

                            {!isKids && (
                                <div className="mb-8">
                                    <label className="text-gray-400 text-sm block mb-3 uppercase tracking-wider">Elige tu color</label>
                                    <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                                        {AVATAR_OPTIONS.map((avatar) => (
                                            <img 
                                                key={avatar.url}
                                                src={avatar.url}
                                                alt={avatar.name}
                                                onClick={() => setSelectedAvatar(avatar.url)}
                                                className={`w-12 h-12 rounded cursor-pointer transition-all border-2 ${selectedAvatar === avatar.url ? 'border-white scale-110' : 'border-transparent opacity-60 hover:opacity-100'}`}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center gap-3 mb-10 cursor-pointer select-none" onClick={toggleKids}>
                                <div className={`w-6 h-6 border-2 flex items-center justify-center transition-colors ${isKids ? 'bg-netflix-red border-netflix-red' : 'border-gray-500'}`}>
                                    {isKids && <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>}
                                </div>
                                <span className="text-lg">¿Es un niño?</span>
                            </div>

                            <div className="flex gap-4">
                                <button 
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 bg-white text-black font-bold py-3 hover:bg-gray-200 transition-colors disabled:opacity-50"
                                >
                                    {saving ? 'Guardando...' : 'CONTINUAR'}
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => setShowAddForm(false)}
                                    className="flex-1 border border-gray-500 text-gray-400 font-bold py-3 hover:text-white hover:border-white transition-all uppercase"
                                >
                                    CANCELAR
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <button 
                onClick={logout}
                className="mt-20 px-8 py-2 border border-gray-500 text-gray-500 hover:text-white hover:border-white transition-all uppercase tracking-widest text-sm"
            >
                Cerrar sesión
            </button>

            <style dangerouslySetInnerHTML={{ __html: `
                @keyframes fade-in {
                    from { opacity: 0; transform: scale(1.1); }
                    to { opacity: 1; transform: scale(1); }
                }
                .animate-fade-in {
                    animation: fade-in 0.6s ease-out forwards;
                }
            `}} />
        </div>
    );
};

export default Profiles;
