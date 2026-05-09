import React from 'react';
import icon from '@/assets/icon.jpg';

interface HeaderProps {
  onLogoClick?: () => void;
  showBorder?: boolean;
}

export function Header({ onLogoClick, showBorder = false }: HeaderProps) {
  return (
    <header
      className={`px-6 py-4 flex items-center justify-between relative z-30 ${showBorder ? 'border-b border-onyx-border bg-onyx-surface' : ''}`}
    >
      <button onClick={onLogoClick}>
        <img
          src={icon}
          alt="App Icon"
          className="w-12 h-12 rounded-md hover:opacity-80 transition-opacity"
          draggable="false"
        />
      </button>
    </header>
  );
}
