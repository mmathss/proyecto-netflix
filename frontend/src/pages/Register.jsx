import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const Register = ({ onToggle }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });
  const { register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await register(username, email, password);
      setMessage({ text: '¡Registro exitoso! Ya puedes iniciar sesión.', type: 'success' });
      setTimeout(onToggle, 2000);
    } catch (err) {
      setMessage({ text: 'Error al registrar usuario. Intenta de nuevo.', type: 'error' });
    }
  };

  return (
    <div className="flex items-center justify-center h-screen bg-netflix-dark bg-[url('https://assets.nflxext.com/ffe/siteui/vlv3/f841d4c7-10e1-40af-bca1-07a3f8dc14b9/af6a147e-07ca-452f-b44c-006f69c57d54/MX-es-20220502-popsignuptwoweeks-perspective_alpha_website_medium.jpg')] bg-cover bg-center">
      <div className="absolute inset-0 bg-black/60" />
      
      <div className="relative z-10 bg-black/75 p-16 rounded-md w-full max-w-md border border-white/10">
        <h1 className="text-3xl font-bold mb-8">Unirte a Netflix</h1>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input 
            type="text" 
            placeholder="Nombre de usuario" 
            className="p-3 bg-zinc-800 rounded-md focus:outline-none focus:ring-2 focus:ring-netflix-red"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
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
          
          {message.text && (
            <p className={`text-sm font-medium ${message.type === 'error' ? 'text-netflix-red' : 'text-green-500'}`}>
              {message.text}
            </p>
          )}

          <button 
            type="submit" 
            className="bg-netflix-red text-white py-3 rounded-md font-bold mt-4 hover:bg-netflix-red/90 transition-colors"
          >
            Registrarse
          </button>
        </form>
        
        <div className="mt-8 text-netflix-gray text-sm">
          <span>¿Ya tienes cuenta? </span>
          <button onClick={onToggle} className="text-white hover:underline font-bold">Inicia sesión ahora.</button>
        </div>
      </div>
    </div>
  );
};

export default Register;
