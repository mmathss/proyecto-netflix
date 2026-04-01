-- Forzar la creación de la extensión en ag_catalog
CREATE EXTENSION IF NOT EXISTS age SCHEMA ag_catalog;
LOAD 'age';

-- Configurar búsqueda (ag_catalog es para consultas Cypher, pero el esquema por defecto debe ser public)
SET search_path = public, ag_catalog;

-- Crear grafo si no existe (con manejo de error manual para ser más robusto)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM ag_catalog.ag_graph WHERE name = 'netflix_graph') THEN
        PERFORM create_graph('netflix_graph');
    END IF;
END $$;

-- Tabla de Usuarios (Explícitamente en public)
CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'user',
    plan VARCHAR(20) DEFAULT 'basic', -- basic, standard, premium
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Perfiles (Tipo Netflix)
CREATE TABLE IF NOT EXISTS public.profiles (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    avatar_url VARCHAR(255),
    is_kids BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Videos (Simplificada con metadatos JSONB)
CREATE TABLE IF NOT EXISTS public.videos (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    s3_key VARCHAR(255) NOT NULL,
    thumbnail_url VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending', -- pending, processing, ready, error
    metadata JSONB DEFAULT '{}', -- Contiene: description, material_type, genre, release_year, cast, episodes, duration, etc.
    user_id INT REFERENCES public.users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Mi Lista (Favoritos por Perfil)
CREATE TABLE IF NOT EXISTS public.user_list (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES public.users(id) ON DELETE CASCADE,
    profile_id INT REFERENCES public.profiles(id) ON DELETE CASCADE,
    video_id INT REFERENCES public.videos(id) ON DELETE CASCADE,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(profile_id, video_id)
);

-- Datos de semilla (Seeding)
-- 1. Usuario Administrador (Password: password123, Plan: Premium)
INSERT INTO public.users (username, email, password, role, plan) 
VALUES ('admin', 'admin@netflix.com', '$2b$10$0rE4MOgVJh0bWUbL2LyNyu9agcJr3zEO.7M9Ijp/5jt3kxyA/dAbq', 'admin', 'premium')
ON CONFLICT (email) DO NOTHING;

-- 2. Perfiles para Admin
DO $$
DECLARE 
    admin_id INT;
BEGIN
    SELECT id INTO admin_id FROM public.users WHERE email = 'admin@netflix.com';
    IF admin_id IS NOT NULL THEN
        INSERT INTO public.profiles (user_id, name, avatar_url, is_kids) VALUES 
        (admin_id, 'Matias', 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png', FALSE),
        (admin_id, 'Kids', 'https://wallpapers.com/images/hd/netflix-profile-pictures-1000-x-1000-881647f4u96p78jg.jpg', TRUE)
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- No hay videos pre-insertados (Proyecto Vacío de Fábrica)

