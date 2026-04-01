import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const Login = ({ onToggle }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch (err) {
      setError('Credenciales inválidas o error de conexión.');
    }
  };

  return (
    <div className="flex items-center justify-center h-screen bg-netflix-dark bg-[url('https://assets.nflxext.com/ffe/siteui/vlv3/f841d4c7-10e1-40af-bca1-07a3f8dc14b9/af6a147e-07ca-452f-b44c-006f69c57d54/MX-es-20220502-popsignuptwoweeks-perspective_alpha_website_medium.jpg')] bg-cover bg-center">
      <div className="absolute inset-0 bg-black/60" />
      
      <div className="relative z-10 bg-black/75 p-16 rounded-md w-full max-w-md border border-white/10">
        <h1 className="text-3xl font-bold mb-8">Iniciar Sesión</h1>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input 
            type="email" 
            placeholder="Email" 
            className="p-3 bg-zinc-800 rounded-md focus:outline-none focus:ring-2 focus:ring-netflix-red"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input 
            type="password" 
            placeholder="Contraseña" 
            className="p-3 bg-zinc-800 rounded-md focus:outline-none focus:ring-2 focus:ring-netflix-red"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          
          {error && <p className="text-netflix-red text-sm font-medium">{error}</p>}

          <button 
            type="submit" 
            className="bg-netflix-red text-white py-3 rounded-md font-bold mt-4 hover:bg-netflix-red/90 transition-colors"
          >
            Siguiente
          </button>
        </form>
        
        <div className="mt-8 text-netflix-gray text-sm">
          <span>¿Primera vez en Netflix? </span>
          <button onClick={onToggle} className="text-white hover:underline font-bold">Suscríbete ahora.</button>
        </div>
        
        <div className="mt-4 text-netflix-gray flex justify-between items-center text-sm">
          <div className="flex items-center gap-2">
            <input type="checkbox" className="w-4 h-4 accent-netflix-red" />
            <span>Recuérdame</span>
          </div>
          <a href="#" className="hover:underline">¿Necesitas ayuda?</a>
        </div>
      </div>
    </div>
  );
};

export default Login;
