
import React, { useState, useRef, useEffect } from 'react';
import { Language } from '../types';
import { SUPPORTED_LANGUAGES } from '../constants';
import { ChevronDown, Search } from 'lucide-react';

interface LanguageSelectorProps {
  selected: Language;
  onSelect: (lang: Language) => void;
  label: string;
  disabled?: boolean;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ selected, onSelect, label, disabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredLanguages = SUPPORTED_LANGUAGES.filter(lang => 
    lang.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  return (
    <div className="relative flex-1 min-w-[140px]" ref={dropdownRef}>
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 ml-1">{label}</p>
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center justify-between bg-slate-800/40 hover:bg-slate-700/60 p-4 rounded-[20px] border border-white/5 transition-all ${disabled ? 'opacity-30' : 'active:scale-95 shadow-sm'}`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="text-2xl drop-shadow-md">{selected.flag}</span>
          <span className="font-bold truncate text-slate-100 text-sm tracking-tight">{selected.name}</span>
        </div>
        <ChevronDown size={18} className={`text-slate-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-4 bg-slate-900 border border-white/10 rounded-[28px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-50 max-h-[400px] flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300 backdrop-blur-3xl">
          <div className="p-4 border-b border-white/5 bg-white/5">
            <div className="flex items-center bg-darker rounded-[18px] px-3 border border-white/10 focus-within:border-primary/50 transition-colors">
              <Search size={18} className="text-slate-500" />
              <input 
                type="text"
                placeholder="Procurar idioma..."
                className="w-full bg-transparent p-4 text-sm font-medium outline-none text-white placeholder-slate-600"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <div className="overflow-y-auto no-scrollbar flex-1 p-2">
            {filteredLanguages.map(lang => (
              <button
                key={lang.code}
                onClick={() => {
                  onSelect(lang);
                  setIsOpen(false);
                  setSearch('');
                }}
                className={`w-full flex items-center gap-4 p-4 rounded-[20px] hover:bg-white/5 transition-colors text-left ${selected.code === lang.code ? 'bg-primary/20 text-white' : 'text-slate-400'}`}
              >
                <span className="text-2xl">{lang.flag}</span>
                <span className="font-bold text-sm">{lang.name}</span>
                {selected.code === lang.code && <div className="ml-auto w-2 h-2 bg-primary rounded-full"></div>}
              </button>
            ))}
            {filteredLanguages.length === 0 && (
              <div className="p-8 text-center text-slate-600 text-sm font-medium">Nenhum idioma encontrado</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
