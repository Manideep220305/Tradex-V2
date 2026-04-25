import { createElement, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useClerk } from '@clerk/clerk-react';
import { 
  LayoutDashboard, 
  PieChart, 
  History, 
  Newspaper,
  Bot, 
  LogOut, 
  Menu, 
  X 
} from 'lucide-react';
import './Sidebar.css';

const NavItem = ({ to, icon: IconComponent, label, isOpen, active }) => (
  <Link
    to={to}
    className={`nav-item ${active ? 'active' : ''}`}
    title={isOpen ? '' : label}
  >
    <div className="icon-box">
      {createElement(IconComponent, { size: 22, strokeWidth: 2.5 })}
    </div>
    {isOpen && <span className="label">{label}</span>}
  </Link>
);

const Sidebar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { signOut } = useClerk();

  const toggleSidebar = () => setIsOpen(!isOpen);

  const handleLogout = async () => {
    await signOut({ redirectUrl: '/' });
  };

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      
      {/* 1. TOP SECTION */}
      <div className="sidebar-top">
        <button onClick={toggleSidebar} className="hamburger-btn">
          {isOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        
        <div className="logo-container">
          {isOpen ? (
            <h2 className="full-logo">Trade<span className="green">X</span></h2>
          ) : (
            <h2 className="mini-logo">T<span className="green">X</span></h2>
          )}
        </div>
      </div>

      {/* 2. NAVIGATION */}
      <nav className="sidebar-nav">
        <NavItem to="/dashboard" label="Overview" icon={LayoutDashboard} isOpen={isOpen} active={isActive('/dashboard')} />
        <NavItem to="/portfolio" label="Portfolio" icon={PieChart} isOpen={isOpen} active={isActive('/portfolio')} />
        <NavItem to="/transactions" label="History" icon={History} isOpen={isOpen} active={isActive('/transactions')} />
        <NavItem to="/news" label="News" icon={Newspaper} isOpen={isOpen} active={isActive('/news')} />
        <NavItem to="/ai" label="AI Analyst" icon={Bot} isOpen={isOpen} active={isActive('/ai')} />
      </nav>

      {/* 3. LOGOUT */}
      <div className="sidebar-footer">
        <button onClick={handleLogout} className="nav-item logout-btn">
          <div className="icon-box">
            <LogOut size={22} />
          </div>
          {isOpen && <span className="label">Logout</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
