import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Profiles from './pages/Profiles';
import Browse from './pages/Browse';
import Login from './pages/Login';
import Register from './pages/Register';

const AppContent = () => {
  const { user, loading } = useAuth();
  const [isLogin, setIsLogin] = React.useState(true);

  if (loading) return null;

  // 1. Si no hay usuario, mostrar Login/Register
  if (!user) {
    return isLogin ? (
      <Login onToggle={() => setIsLogin(false)} />
    ) : (
      <Register onToggle={() => setIsLogin(true)} />
    );
  }

  // 2. Si hay usuario pero NO ha seleccionado perfil, mostrar pantalla de Perfiles
  if (!user.profileId) {
    return <Profiles />;
  }

  // 3. Si tiene usuario y perfil activo, mostrar Browse
  return <Browse />;
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
