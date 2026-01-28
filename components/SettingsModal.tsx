
import React, { useEffect, useState } from 'react';
import { X, Download, Trash2, Check, RefreshCw, AlertCircle, WifiOff, Mic2, User, Gauge } from 'lucide-react';
import { SUPPORTED_LANGUAGES, GEMINI_VOICES } from '../constants';
import { offlineManager } from '../services/offlineManager';
import { PackStatus } from '../types';

interface SettingsModalProps {
  onClose: () => void;
  selectedVoice: string;
  onSelectVoice: (voice: string) => void;
  playbackSpeed: number;
  onSelectSpeed: (speed: number) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, selectedVoice, onSelectVoice, playbackSpeed, onSelectSpeed }) => {
  const [statuses, setStatuses] = useState<Record<string, PackStatus>>({});
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<'voice' | 'offline'>('voice');

  useEffect(() => {
    // Subscribe to manager updates
    const updateState = () => {
      const newStatuses: Record<string, PackStatus> = {};
      SUPPORTED_LANGUAGES.forEach(lang => {
        newStatuses[lang.code] = offlineManager.getPackStatus(lang.code);
      });
      setStatuses(newStatuses);
    };

    updateState();
    const unsubscribe = offlineManager.subscribe(updateState);
    return unsubscribe;
  }, []);

  const handleDownload = (code: string) => {
    offlineManager.downloadPack(code, (percent) => {
      setProgress(prev => ({ ...prev, [code]: percent }));
    });
  };

  const handleDelete = (code: string) => {
    if (confirm('Delete this language pack? You will not be able to use it offline.')) {
      offlineManager.deletePack(code);
      setProgress(prev => {
        const next = { ...prev };
        delete next[code];
        return next;
      });
    }
  };

  const handleUpdate = (code: string) => {
     handleDownload(code);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-card w-full max-w-md rounded-2xl border border-slate-700 shadow-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="p-4 border-b border-slate-700 flex items-center justify-between bg-slate-900/50 rounded-t-2xl">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            Settings
          </h2>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-full transition-colors text-slate-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700">
            <button 
                onClick={() => setActiveTab('voice')}
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'voice' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
                Interpreter Voice
            </button>
            <button 
                onClick={() => setActiveTab('offline')}
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === 'offline' ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
                Offline Packs
            </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 no-scrollbar">
          
          {/* VOICE TAB */}
          {activeTab === 'voice' && (
              <div className="space-y-6">
                  <div>
                    <p className="text-xs text-slate-400 mb-2">Select the voice persona for the interpreter.</p>
                    <div className="space-y-3">
                      {GEMINI_VOICES.map((voice) => (
                          <button
                            key={voice.name}
                            onClick={() => onSelectVoice(voice.name)}
                            className={`w-full flex items-center p-3 rounded-xl border transition-all ${
                                selectedVoice === voice.name 
                                ? 'bg-primary/10 border-primary shadow-[0_0_15px_-5px_rgba(99,102,241,0.3)]' 
                                : 'bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 hover:border-slate-600'
                            }`}
                          >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${selectedVoice === voice.name ? 'bg-primary text-white' : 'bg-slate-700 text-slate-400'}`}>
                                {voice.gender === 'Male' ? <User size={20} /> : <User size={20} className="font-light" />}
                            </div>
                            <div className="flex-1 text-left">
                                <h3 className={`font-medium ${selectedVoice === voice.name ? 'text-white' : 'text-slate-200'}`}>{voice.name}</h3>
                                <p className="text-xs text-slate-500">{voice.gender} • {voice.description}</p>
                            </div>
                            {selectedVoice === voice.name && (
                                <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                                    <Check size={12} className="text-white" />
                                </div>
                            )}
                          </button>
                      ))}
                    </div>
                  </div>

                  {/* Speed Control */}
                  <div className="pt-4 border-t border-slate-700/50">
                      <div className="flex justify-between items-center mb-4">
                          <div className="flex items-center gap-2 text-slate-200">
                              <Gauge size={18} />
                              <span className="font-medium text-sm">Playback Speed</span>
                          </div>
                          <span className="text-primary font-bold text-sm bg-primary/10 px-2 py-1 rounded-md">
                              {playbackSpeed}x
                          </span>
                      </div>
                      
                      <div className="relative h-12 flex items-center">
                          <input 
                              type="range" 
                              min="0.5" 
                              max="2.0" 
                              step="0.25"
                              value={playbackSpeed}
                              onChange={(e) => onSelectSpeed(parseFloat(e.target.value))}
                              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                          {/* Ticks */}
                          <div className="absolute top-8 left-0 right-0 flex justify-between px-1">
                              <span className="text-[10px] text-slate-500">0.5x</span>
                              <span className="text-[10px] text-slate-500">1.0x</span>
                              <span className="text-[10px] text-slate-500">2.0x</span>
                          </div>
                      </div>
                  </div>
              </div>
          )}

          {/* OFFLINE TAB */}
          {activeTab === 'offline' && (
            <div className="space-y-2">
                 <div className="flex items-center gap-2 mb-4 p-3 bg-slate-800/50 rounded-lg">
                    <WifiOff size={20} className="text-secondary" />
                    <p className="text-xs text-slate-300">Downloaded languages work without an internet connection.</p>
                 </div>
                 {SUPPORTED_LANGUAGES.map((lang) => {
                    const status = statuses[lang.code] || 'idle';
                    const currentProgress = progress[lang.code] || 0;
                    const mockSize = Math.floor(lang.name.length * 12.5) + " MB"; 

                    return (
                    <div key={lang.code} className="bg-slate-800/50 rounded-xl p-3 flex items-center gap-3 border border-slate-700/50">
                        <span className="text-2xl">{lang.flag}</span>
                        <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-slate-200 truncate">{lang.name}</h3>
                        <p className="text-xs text-slate-500">{mockSize}</p>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                        {status === 'downloading' ? (
                            <div className="relative w-10 h-10 flex items-center justify-center">
                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                <path className="text-slate-700" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                                <path className="text-primary transition-all duration-300 ease-out" strokeDasharray={`${currentProgress}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                            </svg>
                            <span className="absolute text-[10px] font-bold">{currentProgress}%</span>
                            </div>
                        ) : status === 'downloaded' ? (
                            <div className="flex items-center gap-1">
                            <span className="text-xs text-secondary font-medium mr-1">Ready</span>
                            <button 
                                onClick={() => handleDelete(lang.code)}
                                className="p-2 bg-slate-700/50 hover:bg-red-500/20 hover:text-red-400 rounded-lg transition-colors text-slate-400"
                            >
                                <Trash2 size={16} />
                            </button>
                            </div>
                        ) : status === 'update_available' ? (
                            <button 
                            onClick={() => handleUpdate(lang.code)}
                            className="flex items-center gap-2 px-3 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg transition-colors text-sm font-medium"
                            >
                            <RefreshCw size={14} /> Update
                            </button>
                        ) : (
                            <button 
                            onClick={() => handleDownload(lang.code)}
                            className="p-2 bg-slate-700 hover:bg-primary hover:text-white rounded-lg transition-colors text-slate-300"
                            >
                            <Download size={18} />
                            </button>
                        )}
                        </div>
                    </div>
                    );
                })}
            </div>
          )}

        </div>
        
        {/* Footer */}
        {activeTab === 'offline' && (
            <div className="p-4 border-t border-slate-700 bg-slate-900/30 rounded-b-2xl">
                <button 
                    onClick={() => offlineManager.checkForUpdates()}
                    className="w-full py-2 text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center justify-center gap-2"
                >
                    <RefreshCw size={12} /> Check for updates
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default SettingsModal;
