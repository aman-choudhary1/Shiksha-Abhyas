import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LogOut,
  Menu,
  X,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Bell,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import '../admin/Portal.css';

const ROLE_THEME = {
  admin: {
    accent: '#6366F1',
    grad: 'linear-gradient(135deg, #818CF8, #C084FC)',
    sb: 'linear-gradient(165deg, #1E1B4B 0%, #312E81 46%, #581C87 100%)',
    glow1: 'rgba(129, 140, 248, 0.55)',
    glow2: 'rgba(232, 121, 249, 0.42)',
  },
  student: {
    accent: '#6366F1',
    grad: 'linear-gradient(135deg, #38BDF8, #818CF8)',
    sb: 'linear-gradient(165deg, #0C1E4A 0%, #1E3A8A 44%, #4C1D95 100%)',
    glow1: 'rgba(56, 189, 248, 0.5)',
    glow2: 'rgba(167, 139, 250, 0.5)',
  },
  teacher: {
    accent: '#059669',
    grad: 'linear-gradient(135deg, #34D399, #22D3EE)',
    sb: 'linear-gradient(165deg, #022C22 0%, #065F46 46%, #155E75 100%)',
    glow1: 'rgba(52, 211, 153, 0.5)',
    glow2: 'rgba(34, 211, 238, 0.42)',
  },
  parent: {
    accent: '#EA580C',
    grad: 'linear-gradient(135deg, #FBBF24, #F472B6)',
    sb: 'linear-gradient(165deg, #431407 0%, #9A3412 46%, #9D174D 100%)',
    glow1: 'rgba(251, 191, 36, 0.48)',
    glow2: 'rgba(244, 114, 182, 0.45)',
  },
};

const SEGMENT_LABELS = {
  create: 'Create',
  take: 'Take Test',
};

function useCurrentSection(navItems, role) {
  const { pathname } = useLocation();
  return useMemo(() => {
    const match = [...navItems]
      .sort((a, b) => b.to.length - a.to.length)
      .find((n) => pathname === n.to || pathname.startsWith(`${n.to}/`));
    const section = match || navItems[0];
    const rest = pathname.slice(section.to.length).split('/').filter(Boolean);
    const last = rest[rest.length - 1];
    const sub = last && SEGMENT_LABELS[last] ? SEGMENT_LABELS[last] : null;
    return { section, sub, isHome: section.to === `/${role}` && !sub };
  }, [navItems, pathname, role]);
}

export default function PortalShell({
  role,
  portalTitle,
  portalSubtitle,
  badgeLabel,
  navItems,
  notificationsTo,
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sp_sidebar_collapsed') === '1');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const { section, sub } = useCurrentSection(navItems, role);

  const theme = ROLE_THEME[role] || ROLE_THEME.admin;
  const accent = theme.accent;
  const initials = (user?.name || badgeLabel || 'U')
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  useEffect(() => {
    localStorage.setItem('sp_sidebar_collapsed', collapsed ? '1' : '0');
  }, [collapsed]);

  // Close menus when the route changes (state adjusted during render, no effect needed)
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
    setMenuOpen(false);
  }

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  // Close user menu on outside click
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    document.title = `${sub || section.label} · ${portalTitle} | Shiksha Abhyas`;
  }, [section, sub, portalTitle]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNav = (isCollapsed, variant) => (
    <>
      <div className="sb-glow" aria-hidden="true" />
      <div className="sb-brand">
        <div className="sb-logo">
          <GraduationCap size={20} color="#fff" strokeWidth={2.2} />
        </div>
        {!isCollapsed && (
          <div className="sb-brand-text">
            <span className="sb-brand-name">Shiksha Abhyas</span>
            <span className="sb-brand-sub">{portalTitle} · {portalSubtitle}</span>
          </div>
        )}
      </div>

      <nav className="sb-nav" aria-label={`${portalTitle} navigation`}>
        {!isCollapsed && <div className="sb-section-label">Menu</div>}
        {navItems.map((n, i) => {
          const NavIcon = n.icon;
          return (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end ?? n.to === `/${role}`}
              className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}
              title={isCollapsed ? n.label : undefined}
              style={{ animationDelay: `${60 + i * 45}ms` }}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId={`sb-pill-${variant}`}
                      className="sb-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <NavIcon size={18} strokeWidth={2} className="sb-link-icon" />
                  {!isCollapsed && <span className="sb-link-label">{n.label}</span>}
                  {n.badge > 0 && <span className="sb-badge" aria-label={`${n.badge} new`}>{n.badge > 99 ? '99+' : n.badge}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="sb-footer">
        <div className={`sb-user ${isCollapsed ? 'is-collapsed' : ''}`}>
          <div className="avatar">{initials}</div>
          {!isCollapsed && (
            <div className="sb-user-meta">
              <span className="sb-user-name truncate" title={user?.name}>{user?.name || badgeLabel}</span>
              <span className="sb-user-role">{badgeLabel}</span>
            </div>
          )}
          <button
            type="button"
            className="sb-icon-btn"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`portal-layout portal-role-${role} ${collapsed ? 'sb-collapsed' : ''}`}
      style={{
        '--role-accent': accent,
        '--role-grad': theme.grad,
        '--sb-bg': theme.sb,
        '--sb-glow-1': theme.glow1,
        '--sb-glow-2': theme.glow2,
      }}
    >
      {/* Desktop sidebar */}
      <aside className="sb desktop-only" aria-label="Sidebar">
        {renderNav(collapsed, 'desk')}
        <button
          type="button"
          className="sb-collapse-btn"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
        </button>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="sb sb-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              <button
                type="button"
                className="sb-icon-btn sb-drawer-close"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
              {renderNav(false, 'drawer')}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="portal-body">
        {/* Top bar */}
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="sb-icon-btn mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <nav className="crumbs" aria-label="Breadcrumb">
              <span className="crumb-root">{portalTitle}</span>
              <ChevronRight size={14} className="crumb-sep" />
              {sub ? (
                <>
                  <NavLink to={section.to} end className="crumb-link">{section.label}</NavLink>
                  <ChevronRight size={14} className="crumb-sep" />
                  <span className="crumb-current">{sub}</span>
                </>
              ) : (
                <span className="crumb-current">{section.label}</span>
              )}
            </nav>
          </div>

          <div className="topbar-right">
            {notificationsTo && (
              <NavLink to={notificationsTo} className="topbar-icon-btn" aria-label="Notifications" title="Notifications">
                <Bell size={17} />
              </NavLink>
            )}

            <div className="user-menu" ref={menuRef}>
              <button
                type="button"
                className="user-menu-btn"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <div className="avatar avatar-sm">{initials}</div>
                <span className="user-menu-name desktop-only">{user?.name?.split(' ')[0] || badgeLabel}</span>
                <ChevronDown size={14} className="desktop-only" />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    className="user-menu-pop"
                    role="menu"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.12 }}
                  >
                    <div className="user-menu-head">
                      <div className="avatar">{initials}</div>
                      <div style={{ minWidth: 0 }}>
                        <div className="sb-user-name truncate">{user?.name || badgeLabel}</div>
                        <div className="text-xs text-dim truncate">{user?.email || user?.phone || badgeLabel}</div>
                      </div>
                    </div>
                    <button type="button" role="menuitem" className="user-menu-item is-danger" onClick={handleLogout}>
                      <LogOut size={15} /> Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="portal-main" id="main-content">
          <motion.div
            key={section.to}
            className="portal-main-inner"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
