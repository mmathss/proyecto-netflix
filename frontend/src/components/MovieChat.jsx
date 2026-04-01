import React, { useState, useRef, useEffect } from 'react';
import { Send, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

const MovieChat = ({ movieId }) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const { user } = useAuth();
  const messagesEndRef = useRef(null);
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002/api/v1';

  // Scroll al último mensaje (Solo si hay mensajes nuevos)
  useEffect(() => {
    if (messagesEndRef.current && messages.length > 0) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    setError(null);
    setLoading(true);

    // Añadir mensaje del usuario al historial
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    
    // Preparar el espacio para el mensaje del bot
    const botMessageId = Date.now();
    setMessages(prev => [...prev, { id: botMessageId, role: 'bot', content: '' }]);

    const token = localStorage.getItem('token');

    try {
      const response = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          movieId, 
          message: userMessage 
        })
      });

      if (response.status === 429) {
        throw new Error('Haz superado el límite de 5 preguntas por minuto. Espera un momento.');
      }

      if (!response.ok) {
        throw new Error('No se pudo conectar con el Asistente de IA.');
      }

      // Procesar el SSE Stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      
      let doneReading = false;
      while (!doneReading) {
        const { value, done } = await reader.read();
        if (done) {
          doneReading = true;
          break;
        }

        const chunkText = decoder.decode(value, { stream: true });
        const lines = chunkText.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.error) {
                 setError(data.error);
                 break;
              }

              if (data.done) {
                 break;
              }

              if (data.text) {
                // Actualizar el contenido del mensaje del bot carácter por carácter
                setMessages(prev => prev.map(msg => 
                  msg.id === botMessageId 
                    ? { ...msg, content: msg.content + data.text }
                    : msg
                ));
              }
            } catch (err) {
              console.error('Error parseando chunk SSE:', err);
            }
          }
        }
      }
    } catch (err) {
      setError(err.message);
      // Quitar el mensaje vacío si falló antes de empezar
      setMessages(prev => prev.filter(msg => msg.id !== botMessageId || msg.content !== ''));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="mt-4 pt-4 border-t border-white/10 flex flex-col gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Historial de Mensajes */}
      <div className="flex flex-col gap-2 max-h-[80px] overflow-y-auto no-scrollbar scroll-smooth">
        {messages.map((msg, idx) => (
          <div 
            key={msg.id || idx} 
            className={`text-[11px] leading-snug p-2 rounded-md ${
              msg.role === 'user' 
                ? 'bg-white/10 text-white self-end ml-4' 
                : 'bg-transparent text-[#B3B3B3] self-start mr-4'
            }`}
          >
            {msg.role === 'bot' && (
              <span className="font-bold text-[#E50914] mr-1">TUDUM:</span>
            )}
            {msg.content}
            {msg.role === 'bot' && loading && msg.id === messages[messages.length-1]?.id && (
               <span className="inline-block w-1.5 h-3 ml-1 bg-[#B3B3B3] animate-pulse align-middle"></span>
            )}
          </div>
        ))}
        {error && (
          <div className="text-[10px] text-[#E50914] flex items-center gap-1 bg-red-900/20 p-1.5 rounded">
            <AlertCircle className="w-3 h-3" />
            <span>{error}</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input de Chat */}
      <form onSubmit={handleSubmit} className="relative mt-1">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pregúntale a la IA sobre esta peli..."
          disabled={loading || !user}
          className="w-full bg-[#000000] text-white text-[11px] placeholder-white/40 border border-white/20 rounded-full px-3 py-1.5 pr-8 focus:outline-none focus:border-white/50 transition-colors disabled:opacity-50"
        />
        <button 
          type="submit" 
          disabled={!input.trim() || loading || !user}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-[#E50914] transition-colors disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E50914]" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
        </button>
      </form>
    </div>
  );
};

export default MovieChat;
