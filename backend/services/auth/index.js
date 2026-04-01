const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const JWT_LIB = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3003;

// --- CONFIGURACIÓN DE BASE DE DATOS ---
const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'netflix_db',
});

app.use(express.json());
app.use(cors());

// --- JWT SECRET ---
const JWT_SECRET = process.env.JWT_SECRET || 'secret_para_desarrollo_netflix';

// --- ENDPOINTS ---

// Registro de Usuario
app.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO public.users (username, email, password) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, hashedPassword]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[RegisterError]:', err.message);
    if (err.code === '23505') {
      return res.status(409).json({ error: 'El usuario o email ya existe' });
    }
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

// Inicio de Sesión
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña requeridos' });
  }

  try {
    console.log(`[AuthDebug] Intentando login para: "${email}"`);
    const result = await pool.query('SELECT * FROM public.users WHERE email = $1', [email]);
    
    if (result.rows.length === 0) {
      console.warn(`[AuthDebug] Usuario no encontrado para el email: "${email}"`);
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const user = result.rows[0];
    console.log(`[AuthDebug] Usuario encontrado: ${user.username} (Email: ${user.email})`);

    const isMatch = await bcrypt.compare(password, user.password);
    console.log(`[AuthDebug] ¿Contraseña coincide?: ${isMatch}`);

    if (!isMatch) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = JWT_LIB.sign(
      { 
        id: user.id, 
        username: user.username, 
        role: user.role || 'user',
        plan: user.plan || 'basic'
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email, plan: user.plan }
    });
  } catch (err) {
    console.error('[LoginError]:', err.message);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// --- GESTIÓN DE PERFILES ---

// Obtener perfiles del usuario
app.get('/profiles', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No autorizado' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = JWT_LIB.verify(token, JWT_SECRET);
    const result = await pool.query('SELECT * FROM public.profiles WHERE user_id = $1', [decoded.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(401).json({ error: 'Token inválido' });
  }
});

// Crear nuevo perfil
app.post('/profiles', async (req, res) => {
  const authHeader = req.headers.authorization;
  const { name, avatar_url, is_kids } = req.body;

  if (!authHeader) return res.status(401).json({ error: 'No autorizado' });
  if (!name) return res.status(400).json({ error: 'Nombre de perfil requerido' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = JWT_LIB.verify(token, JWT_SECRET);
    
    // Validar límite de 5 perfiles
    const countRes = await pool.query('SELECT COUNT(*) FROM public.profiles WHERE user_id = $1', [decoded.id]);
    if (parseInt(countRes.rows[0].count) >= 5) {
      return res.status(400).json({ error: 'Límite de 5 perfiles alcanzado' });
    }

    const result = await pool.query(
      'INSERT INTO public.profiles (user_id, name, avatar_url, is_kids) VALUES ($1, $2, $3, $4) RETURNING *',
      [decoded.id, name, avatar_url || 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png', is_kids || false]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(401).json({ error: 'Token inválido' });
  }
});

// Seleccionar perfil (Emite nuevo token con profileId)
app.post('/select-profile', async (req, res) => {
  const authHeader = req.headers.authorization;
  const { profileId } = req.body;

  if (!authHeader) return res.status(401).json({ error: 'No autorizado' });
  if (!profileId) return res.status(400).json({ error: 'ID de perfil requerido' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = JWT_LIB.verify(token, JWT_SECRET);
    
    // Verificar que el perfil pertenece al usuario
    const profileRes = await pool.query('SELECT * FROM public.profiles WHERE id = $1 AND user_id = $2', [profileId, decoded.id]);
    if (profileRes.rows.length === 0) {
      return res.status(403).json({ error: 'Perfil no válido para este usuario' });
    }

    const profile = profileRes.rows[0];
    
    // Crear nuevo token con información del perfil
    const newToken = JWT_LIB.sign(
      { 
        id: decoded.id, 
        username: decoded.username, 
        role: decoded.role,
        plan: decoded.plan,
        profileId: profile.id,
        profileName: profile.name,
        isKids: profile.is_kids
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token: newToken, profile });
  } catch (err) {
    res.status(401).json({ error: 'Token inválido' });
  }
});

// Verificación de Token
app.get('/verify', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sin token de autorización' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = JWT_LIB.verify(token, JWT_SECRET);
    res.json({ valid: true, user: decoded });
  } catch (err) {
    res.status(401).json({ valid: false, error: 'Token inválido o expirado' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[AuthService] Ejecutando en puerto ${PORT}`);
});
