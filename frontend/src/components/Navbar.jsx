import React, { useState } from 'react';
import { Home, Search, Calendar, Monitor, Film, List, LogOut, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NavItem = ({ icon: Icon, label, onClick, active }) => {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center group cursor-pointer py-4 px-4 hover:bg-white/10 transition-colors ${active ? 'border-l-4 border-netflix-red bg-white/5' : ''}`}
    >
      <Icon className={`w-6 h-6 shrink-0 ${active ? 'text-white' : 'text-netflix-gray group-hover:text-white'}`} />
      <span className={`ml-4 whitespace-nowrap overflow-hidden transition-all duration-300 w-0 group-hover:w-32 opacity-0 group-hover:opacity-100 ${active ? 'text-white font-bold' : ''}`}>
        {label}
      </span>
    </div>
  );
};

const Navbar = ({ onPageChange, currentPage }) => {
  const { user, logout, clearProfile } = useAuth();

  return (
    <nav className="fixed left-0 top-0 h-screen bg-netflix-dark text-white flex flex-col items-start w-16 hover:w-48 transition-all duration-300 z-[100] border-r border-white/10 group">
      <div className="p-4 mb-8">
         <div className="w-8 h-8 bg-netflix-red rounded-sm flex items-center justify-center font-bold text-xl">N</div>
      </div>

      <div className="flex-1 w-full">
        <NavItem icon={Home} label="Inicio" onClick={() => onPageChange('home')} active={currentPage === 'home'} />
        <NavItem icon={Search} label="Buscar" onClick={() => onPageChange('search')} active={currentPage === 'search'} />
        {user?.role === 'admin' && (
          <NavItem icon={Shield} label="Administrar" onClick={() => onPageChange('admin')} active={currentPage === 'admin'} />
        )}
        <NavItem icon={Calendar} label="Próximamente" onClick={() => onPageChange('soon')} active={currentPage === 'soon'} />
        <NavItem icon={Monitor} label="Series" onClick={() => onPageChange('series')} active={currentPage === 'series'} />
        <NavItem icon={Film} label="Películas" onClick={() => onPageChange('films')} active={currentPage === 'films'} />
        <NavItem icon={List} label="Mi Lista" onClick={() => onPageChange('mylist')} active={currentPage === 'mylist'} />
      </div>

      <div className="w-full mt-auto mb-4 border-t border-white/5 pt-4">
        {user?.profileId && (
          <div 
            onClick={clearProfile} 
            className="flex items-center group cursor-pointer py-4 px-4 hover:bg-white/10 transition-colors"
          >
            <div className="w-6 h-6 rounded bg-blue-500 flex-shrink-0 flex items-center justify-center text-[10px] font-bold">
              {user.profileName?.substring(0, 1)}
            </div>
            <span className="ml-4 whitespace-nowrap overflow-hidden transition-all duration-300 w-0 group-hover:w-32 opacity-0 group-hover:opacity-100 text-gray-300 text-sm">
              Cambiar Perfil
            </span>
          </div>
        )}

        <div onClick={logout} className="flex items-center group cursor-pointer py-4 px-4 hover:bg-netflix-red/20 transition-colors">
          <LogOut className="w-6 h-6 shrink-0 text-netflix-red" />
          <span className="ml-4 whitespace-nowrap overflow-hidden transition-all duration-300 w-0 group-hover:w-32 opacity-0 group-hover:opacity-100 text-netflix-red font-medium">
            Cerrar Sesión
          </span>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
