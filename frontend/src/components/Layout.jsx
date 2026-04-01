import React from 'react';
import Navbar from './Navbar';

const Layout = ({ children, onPageChange, currentPage }) => {
  return (
    <div className="flex bg-netflix-dark min-h-screen text-white">
      <Navbar onPageChange={onPageChange} currentPage={currentPage} />
      <main className="flex-1 ml-16 transition-all duration-300">
        {children}
      </main>
    </div>
  );
};

export default Layout;
