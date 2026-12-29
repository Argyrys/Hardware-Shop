import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { clsx } from 'clsx';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', roles: ['owner', 'staff', 'accountant'] },
  { name: 'Billing', href: '/billing', roles: ['owner', 'staff'] },
  { name: 'Invoices', href: '/invoices', roles: ['owner', 'staff', 'accountant'] },
  { name: 'Products', href: '/products', roles: ['owner', 'staff'] },
  { name: 'Suppliers', href: '/suppliers', roles: ['owner', 'staff'] },
  { name: 'Purchases', href: '/purchases', roles: ['owner', 'staff'] },
  { name: 'Low Stock', href: '/low-stock', roles: ['owner', 'staff'] },
  { name: 'Stock Adjust', href: '/stock-adjustments', roles: ['owner', 'staff'] },
  { name: 'Stock Transfer', href: '/stock-transfers', roles: ['owner'] },
  { name: 'Reports', href: '/reports', roles: ['owner', 'accountant'] },
  { name: 'Locations', href: '/locations', roles: ['owner'] },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, isOwner } = useAuth();

  const filteredNav = navigation.filter(item => {
    if (isOwner) return true;
    return item.roles.includes(user?.role || 'staff');
  });

  return (
    <>
      {/* Mobile overlay with fade */}
      <div
        className={clsx(
          'fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className={clsx(
        'flex flex-col w-64 bg-gray-900 text-white fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 ease-in-out lg:relative lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex items-center h-16 px-6 border-b border-gray-800">
          <svg className="w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <span className="ml-2 text-xl font-bold">HardwareShop</span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {filteredNav.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              onClick={onClose}
              className={({ isActive }) =>
                clsx(
                  'flex items-center px-3 py-3 text-sm font-medium rounded-lg min-h-[44px]',
                  isActive
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                )
              }
            >
              {item.name}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-gray-800">
          <div className="flex items-center px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-medium">
              {user?.full_name?.charAt(0) || 'U'}
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-white">{user?.full_name}</p>
              <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
