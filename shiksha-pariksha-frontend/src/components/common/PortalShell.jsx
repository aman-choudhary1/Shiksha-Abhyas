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

const ROLE_ACCENT = {
  admin: '#5F63EA',
  teacher: '#059669',
  student: '#5F63EA',
  parent: '#D97706',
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

  const accent = ROLE_ACCENT[role] || ROLE_ACCENT.admin;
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

  const renderNav = (isCollapsed) => (
    <>
      <div className="sb-brand">
        <div className="sb-logo" style={{ background: accent }}>
          <GraduationCap size={18} color="#fff" strokeWidth={2.2} />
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
        {navItems.map((n) => {
          const NavIcon = n.icon;
          return (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end ?? n.to === `/${role}`}
              className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}
              title={isCollapsed ? n.label : undefined}
            >
              <NavIcon size={17} strokeWidth={2} className="sb-link-icon" />
              {!isCollapsed && <span className="sb-link-label">{n.label}</span>}
              {n.badge > 0 && <span className="sb-badge" aria-label={`${n.badge} new`}>{n.badge > 99 ? '99+' : n.badge}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="sb-footer">
        <div className={`sb-user ${isCollapsed ? 'is-collapsed' : ''}`}>
          <div className="avatar" style={{ background: accent }}>{initials}</div>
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
      style={{ '--role-accent': accent }}
    >
      {/* Desktop sidebar */}
      <aside className="sb desktop-only" aria-label="Sidebar">
        {renderNav(collapsed)}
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
              {renderNav(false)}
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
                <div className="avatar avatar-sm" style={{ background: accent }}>{initials}</div>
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
                      <div className="avatar" style={{ background: accent }}>{initials}</div>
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
          <div className="portal-main-inner">{children}</div>
        </main>
      </div>
    </div>
  );
}
