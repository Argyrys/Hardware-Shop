import { useAuth } from '../contexts/AuthContext';
import { Badge } from './ui/Badge';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { location } = useAuth();

  return (
    <header className="flex items-center justify-between h-16 px-4 sm:px-6 bg-white border-b border-gray-200">
      <div className="flex items-center space-x-3">
        <button
          onClick={onMenuClick}
          className="p-2.5 rounded-lg text-gray-600 hover:bg-gray-100 lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-gray-900">HardwareShop</h1>
        {location && (
          <span className="text-sm text-gray-500 hidden sm:inline">| {location.name}</span>
        )}
      </div>

      <div className="flex items-center space-x-3 sm:space-x-4">
        <Badge variant="success">Local Mode</Badge>
      </div>
    </header>
  );
}
