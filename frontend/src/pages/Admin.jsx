import React, { useState } from 'react';
import { Upload, Film, FileText, ImageIcon, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import apiClient from '../api/client';
import axios from 'axios';

const Admin = () => {
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        material_type: 'Película',
        genre: '',
        release_year: new Date().getFullYear(),
        cast: '',
        episodes_count: 0,
        duration: '',
    });
    const [file, setFile] = useState(null);
    const [thumbnailFile, setThumbnailFile] = useState(null);
    
    // Estados de preview para mostrar img
    const [thumbnailPreview, setThumbnailPreview] = useState(null);

    const [status, setStatus] = useState('idle'); // idle, uploading, transcoding, success, error
    const [message, setMessage] = useState('');
    const [progress, setProgress] = useState(0);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && selectedFile.type.startsWith('video/')) {
            setFile(selectedFile);
        } else {
            alert('Por favor selecciona un archivo de video válido.');
        }
    };

    const handleThumbnailChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && (selectedFile.type === 'image/jpeg' || selectedFile.type === 'image/png')) {
            setThumbnailFile(selectedFile);
            setThumbnailPreview(URL.createObjectURL(selectedFile));
        } else {
            alert('Por favor selecciona una imagen válida (.jpg, .png).');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) return alert('Selecciona un video primero.');
        if (!thumbnailFile) return alert('Selecciona una portada o miniatura para el video.');

        setStatus('uploading');
        setMessage('Procesando subida...');
        setProgress(0);

        try {
            // -- PASO 1: Subir Portada (Banner) --
            setMessage('Generando enlace para portada...');
            const { data: imgData } = await apiClient.post('/video/get-image-upload-url', {
                fileName: thumbnailFile.name,
                fileType: thumbnailFile.type,
            });

            const { uploadUrl: imgUploadUrl, publicUrl } = imgData;

            setMessage('Subiendo imagen a la nube...');
            // Subimos la imagen. Ojo, el backend espera que usemos Axios directamente sin validación JWT para subir a S3
            // a esa URL presigned
            await axios.put(imgUploadUrl, thumbnailFile, {
                headers: { 'Content-Type': thumbnailFile.type },
            });

            // -- PASO 2: Solicitar URL de Video y registrar en BD --
            setMessage('Registrando metadatos del video...');
            // Inyectamos la publicUrl y los nuevos campos en la metadata final
            const { data: videoData } = await apiClient.post('/video/get-upload-url', {
                fileName: file.name,
                fileType: file.type,
                title: formData.title,
                description: formData.description,
                thumbnail_url: publicUrl,
                material_type: formData.material_type,
                genre: formData.genre,
                release_year: formData.release_year,
                cast: formData.cast,
                episodes_count: formData.episodes_count,
                duration: formData.duration
            });

            const { uploadUrl: videoUploadUrl, videoId, s3Key: videoS3Key } = videoData;

            // -- PASO 3: Subir Video a S3 --
            setMessage('Subiendo video a la nube...');
            await axios.put(videoUploadUrl, file, {
                headers: { 'Content-Type': file.type },
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setProgress(percentCompleted);
                }
            });

            // -- PASO 4: Notificar al Worker --
            setMessage('Iniciando procesamiento de red (transcodificación)...');
            await apiClient.post('/video/notify-upload-complete', { 
                videoId, 
                s3Key: videoS3Key 
            });

            setStatus('success');
            setMessage(`¡Contenido publicado con éxito! ID: ${videoId}. El procesamiento ha comenzado.`);
            setFormData({ 
                title: '', 
                description: '',
                material_type: 'Película',
                genre: '',
                release_year: new Date().getFullYear(),
                cast: '',
                episodes_count: 0,
                duration: '',
            });
            setFile(null);
            setThumbnailFile(null);
            setThumbnailPreview(null);
        } catch (err) {
            console.error('Error en el proceso de subida:', err);
            setStatus('error');
            setMessage('Error al subir: ' + (err.response?.data?.error || err.message));
        }
    };

    return (
        <div className="max-w-6xl mx-auto pt-10 px-6 pb-20">
            <div className="flex items-center gap-4 mb-10">
                <div className="bg-netflix-red p-3 rounded-lg shadow-lg shadow-netflix-red/20">
                    <Upload className="text-white w-8 h-8" />
                </div>
                <div>
                    <h1 className="text-4xl font-bold text-white tracking-tight">Administración</h1>
                    <p className="text-netflix-gray mt-1">Sube nuevo contenido al catálogo de streaming</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8 bg-zinc-900/50 p-8 rounded-2xl border border-white/5 backdrop-blur-sm">
                
                {/* 1. SECCIÓN METADATOS TEXTUALES */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    <div className="group">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            <Film className="w-4 h-4" /> Título
                        </label>
                        <input
                            required
                            type="text"
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                            placeholder="Ej: Stranger Things"
                        />
                    </div>

                    <div className="group">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            <Film className="w-4 h-4" /> Tipo de Material
                        </label>
                        <select
                            value={formData.material_type}
                            onChange={(e) => setFormData({ ...formData, material_type: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                        >
                            <option value="Película">Película</option>
                            <option value="Serie">Serie</option>
                            <option value="Documental">Documental</option>
                            <option value="Pelicula Interactiva">Película Interactiva</option>
                        </select>
                    </div>

                    <div className="group">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            <div className="w-4 h-4 bg-netflix-gray rounded-full" /> Género
                        </label>
                        <input
                            required
                            type="text"
                            value={formData.genre}
                            onChange={(e) => setFormData({ ...formData, genre: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                            placeholder="Ej: Sci-Fi, Terror..."
                        />
                    </div>

                    <div className="group">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            Año de Estreno
                        </label>
                        <input
                            type="number"
                            value={formData.release_year}
                            onChange={(e) => setFormData({ ...formData, release_year: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                        />
                    </div>

                    <div className="group">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            Duración / Temporadas
                        </label>
                        <input
                            type="text"
                            value={formData.duration}
                            onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                            placeholder="Ej: 1h 20m o 4 Temp."
                        />
                    </div>

                    {formData.material_type === 'Serie' && (
                        <div className="group animate-in fade-in slide-in-from-top-2">
                            <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                                Cantidad de Episodios
                            </label>
                            <input
                                type="number"
                                value={formData.episodes_count}
                                onChange={(e) => setFormData({ ...formData, episodes_count: e.target.value })}
                                className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                            />
                        </div>
                    )}

                    <div className="group md:col-span-2 lg:col-span-1">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            Elenco (Separado por comas)
                        </label>
                        <input
                            type="text"
                            value={formData.cast}
                            onChange={(e) => setFormData({ ...formData, cast: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all"
                            placeholder="Ej: Winona Ryder, David Harbour..."
                        />
                    </div>

                    <div className="group md:col-span-2 lg:col-span-2">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2 group-focus-within:text-white transition-colors">
                            <FileText className="w-4 h-4" /> Sinopsis
                        </label>
                        <textarea
                            required
                            rows="2"
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full bg-zinc-800 text-white p-4 rounded-xl border border-transparent focus:border-netflix-red focus:outline-none transition-all resize-none"
                            placeholder="Describe la trama de tu contenido..."
                        />
                    </div>
                </div>

                {/* 2. SECCIÓN SUBIDA DE ARCHIVOS (IMAGEN Y VIDEO) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    
                    {/* Archivo de Portada (Imagen) */}
                    <div className="flex flex-col">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2">
                            <ImageIcon className="w-4 h-4" /> Portada del Video
                        </label>
                        <div className={`flex-1 min-h-[220px] aspect-video border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all relative overflow-hidden group ${thumbnailFile ? 'border-netflix-red' : 'border-zinc-700 hover:border-zinc-500 bg-zinc-800/20'}`}>
                            <input
                                type="file"
                                accept="image/jpeg, image/png"
                                onChange={handleThumbnailChange}
                                className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full"
                            />
                            {thumbnailFile && thumbnailPreview ? (
                                <>
                                    <div className="absolute inset-0 z-0">
                                        <img src={thumbnailPreview} alt="Preview" className="w-full h-full object-cover opacity-60 group-hover:opacity-30 transition-opacity blur-sm" />
                                    </div>
                                    <div className="relative z-20 text-center flex flex-col items-center justify-center p-4">
                                        <img src={thumbnailPreview} alt="Miniatura" className="w-32 rounded shadow-2xl mb-4 border border-white/20" />
                                        <p className="text-white font-medium truncate max-w-[200px] bg-black/50 px-3 py-1 rounded-full">{thumbnailFile.name}</p>
                                        <button 
                                            type="button" 
                                            onClick={(e) => { e.stopPropagation(); setThumbnailFile(null); setThumbnailPreview(null); }}
                                            className="mt-3 text-xs text-netflix-red hover:underline z-30 font-bold bg-black/60 px-3 py-1 rounded"
                                        >
                                            Cambiar imagen
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center relative z-20">
                                    <ImageIcon className="w-12 h-12 text-zinc-600 mb-4 mx-auto group-hover:scale-110 transition-transform" />
                                    <p className="text-white font-medium">Sube una Portada</p>
                                    <p className="text-netflix-gray text-xs mt-1">.JPG o .PNG recomendado</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Archivo de Video */}
                    <div className="flex flex-col">
                        <label className="flex items-center gap-2 text-sm font-medium text-netflix-gray mb-2">
                            <Film className="w-4 h-4" /> Archivo de Origen
                        </label>
                        <div className={`flex-1 min-h-[220px] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-8 transition-all relative overflow-hidden group ${file ? 'border-netflix-red bg-netflix-red/5' : 'border-zinc-700 hover:border-zinc-500 bg-zinc-800/20'}`}>
                            <input
                                type="file"
                                accept="video/*"
                                onChange={handleFileChange}
                                className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full"
                            />
                            {file ? (
                                <div className="text-center">
                                    <div className="bg-netflix-red/20 p-4 rounded-full mb-4 inline-block">
                                        <Film className="w-10 h-10 text-netflix-red" />
                                    </div>
                                    <p className="text-white font-medium truncate max-w-[200px]">{file.name}</p>
                                    <p className="text-netflix-gray text-xs mt-1">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                                    <button 
                                        type="button" 
                                        onClick={(e) => { e.stopPropagation(); setFile(null); }}
                                        className="mt-4 text-xs text-netflix-red hover:underline z-20 font-bold"
                                    >
                                        Cambiar archivo
                                    </button>
                                </div>
                            ) : (
                                <div className="text-center relative z-20">
                                    <Upload className="w-12 h-12 text-zinc-600 mb-4 mx-auto group-hover:-translate-y-2 transition-transform" />
                                    <p className="text-white font-medium">Haz clic o arrastra un video</p>
                                    <p className="text-netflix-gray text-xs mt-1">MP4, MKV o MOV recomendado</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-6 border-t border-white/10 mt-6">
                    <div className="flex-1 w-full">
                        {status === 'uploading' && (
                            <div className="w-full">
                                <div className="flex justify-between text-xs mb-2">
                                    <span className="text-netflix-gray font-medium">{message}</span>
                                    <span className="text-white font-bold">{progress}%</span>
                                </div>
                                <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-netflix-red transition-all duration-300 shadow-[0_0_10px_rgba(229,9,20,0.5)]"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                        )}
                        {status === 'success' && (
                            <div className="flex items-center gap-2 text-green-500 bg-green-500/10 p-4 rounded-xl border border-green-500/20">
                                <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                                <span className="text-sm font-medium">{message}</span>
                            </div>
                        )}
                        {status === 'error' && (
                            <div className="flex items-center gap-2 text-netflix-red bg-netflix-red/10 p-4 rounded-xl border border-netflix-red/20 shadow-[0_0_15px_rgba(229,9,20,0.2)]">
                                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                                <span className="text-sm font-medium">{message}</span>
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={status === 'uploading'}
                        className={`flex whitespace-nowrap items-center gap-3 px-10 py-5 rounded-xl font-bold text-lg shadow-xl transition-all ${status === 'uploading' ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' : 'bg-netflix-red text-white hover:bg-[#ff1e1e] active:scale-95 shadow-[0_0_20px_rgba(229,9,20,0.3)] hover:shadow-netflix-red/50'}`}
                    >
                        {status === 'uploading' ? (
                            <><Loader2 className="w-6 h-6 animate-spin" /> Subiendo...</>
                        ) : (
                            <><Upload className="w-6 h-6" /> Publicar Contenido</>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default Admin;
