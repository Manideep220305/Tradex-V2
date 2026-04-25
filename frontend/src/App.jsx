import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { Toaster } from 'react-hot-toast';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import TradePage from './pages/TradePage';
import PortfolioPage from './pages/PortfolioPage';
import TransactionsPage from './pages/TransactionsPage';
import ChatPage from './pages/ChatPage';
import NewsPage from './pages/NewsPage';

// Components
import Sidebar from './components/Sidebar';
import './App.css'; 

// 1. The Layout Wrapper
const AppLayout = ({ children }) => {
  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-content">
        {children}
      </div>
    </div>
  );
};

const ProtectedRoute = ({ children }) => {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return null;
  }

  if (!isSignedIn) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

const SmartFallbackRoute = () => {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return null;
  }

  return <Navigate to={isSignedIn ? '/dashboard' : '/'} replace />;
};

function App() {
  return (
    <Router>
      <Toaster 
        position="top-center"
        toastOptions={{
          style: {
            background: '#1a1a1a',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            fontFamily: 'Inter, sans-serif',
            fontSize: '0.95rem',
          },
          success: {
            iconTheme: {
              primary: '#00E676',
              secondary: 'black',
            },
          },
          error: {
            iconTheme: {
              primary: '#FF5252',
              secondary: 'black',
            },
          },
        }} 
      />

      <Routes>
        {/* PUBLIC ROUTES */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login/*" element={<LoginPage />} />
        <Route path="/register/*" element={<RegisterPage />} />

        {/* MAIN DASHBOARD ROUTES */}
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute>
              <AppLayout>
                  <TradePage /> 
              </AppLayout>
            </ProtectedRoute>
          } 
        />
        
        {/* PORTFOLIO ROUTE */}
        <Route 
          path="/portfolio" 
          element={
            <ProtectedRoute>
              <AppLayout>
                <PortfolioPage /> 
              </AppLayout>
            </ProtectedRoute>
          } 
        />
        
        {/* TRANSACTIONS ROUTE */}
        <Route path="/transactions" 
          element={
            <ProtectedRoute>
              <AppLayout>
                <TransactionsPage/>
              </AppLayout>
            </ProtectedRoute>
          } 
        />

        {/* NEWS ROUTE */}
        <Route
          path="/news/*"
          element={
            <ProtectedRoute>
              <AppLayout>
                <NewsPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route path="/dashboard/news" element={<Navigate to="/news" replace />} />
        
        {/* AI ROUTES */}
        <Route path="/ai" element={<ProtectedRoute><AppLayout><ChatPage /></AppLayout></ProtectedRoute>} />

        {/* Legacy alias */}
        <Route path="/trade" element={<ProtectedRoute><AppLayout><TradePage /></AppLayout></ProtectedRoute>} />
        <Route path="*" element={<SmartFallbackRoute />} />

      </Routes>
    </Router>
  );
}

export default App;
