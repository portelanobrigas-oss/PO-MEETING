
import React, { useState } from 'react';
import { User, MoreHorizontal, ThumbsUp, ThumbsDown, Copy, Check } from 'lucide-react';
import { ChatMessage, Language } from '../types';

interface MessageBubbleProps {
  message: ChatMessage;
  sourceLang: Language;
  targetLang: Language;
  voiceName: string;
  onFeedback: (id: string, feedback: 'like' | 'dislike') => void;
}

// Singleton context to prevent "Max AudioContexts" error and manage state better
let sharedUiContext: AudioContext | null = null;

const getUiContext = () => {
  if (!sharedUiContext) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      sharedUiContext = new AudioContextClass();
    }
  }
  return sharedUiContext;
};

const playInteractionSound = async (type: 'success' | 'neutral') => {
  try {
    const ctx = getUiContext();
    if (!ctx) return;

    // Critical: Browsers suspend contexts created outside of gestures or if unused.
    // We must resume it inside the user interaction handler.
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'success') {
      // "Ping" sound
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
      
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      // "Tap" sound
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
      
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Cleanup nodes to prevent memory leaks
    setTimeout(() => {
        osc.disconnect();
        gain.disconnect();
    }, 200);

  } catch (e) {
    console.warn("Audio feedback failed:", e);
  }
};

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, sourceLang, targetLang, voiceName, onFeedback }) => {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  
  const isSource = message.language === sourceLang.name;
  const flag = isSource ? sourceLang.flag : targetLang.flag;
  const botInitial = voiceName.charAt(0);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.text);
    
    // Trigger sound
    playInteractionSound('success');
    
    // Trigger vibration (tactile backup)
    if (navigator.vibrate) navigator.vibrate(15);
    
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-6 group animate-in slide-in-from-bottom-2 fade-in duration-300`}>
      <div className={`flex max-w-[85%] md:max-w-[75%] ${isUser ? 'flex-row-reverse' : 'flex-row'} items-end gap-3`}>
        
        {/* Avatar */}
        <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg border border-white/5 ${
            isUser 
            ? 'bg-slate-700 text-slate-300' 
            : 'bg-gradient-to-br from-primary to-purple-600 text-white'
        }`}>
            {isUser ? <User size={18} /> : <span className="font-bold text-sm">{botInitial}</span>}
        </div>

        {/* Bubble Group */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} flex-1 min-w-0`}>
            
            {/* Metadata */}
            <div className={`flex items-center gap-2 mb-1.5 px-1 text-[11px] font-medium tracking-wide text-slate-400 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                <span className="text-sm grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all">{flag}</span>
                <span className="uppercase">{isSource ? sourceLang.code.split('-')[0] : targetLang.code.split('-')[0]}</span>
            </div>

            {/* Bubble */}
            <div className={`relative px-5 py-3.5 rounded-2xl shadow-sm backdrop-blur-sm border transition-all duration-300 ${
                isUser 
                ? 'bg-slate-800/90 border-slate-700/50 text-slate-100 rounded-tr-sm hover:bg-slate-800' 
                : 'bg-primary/15 border-primary/30 text-white rounded-tl-sm hover:bg-primary/20'
            }`}>
                {!message.isFinal ? (
                    <div className="flex items-center gap-2 text-slate-300">
                        <span className="leading-relaxed">{message.text}</span>
                        <MoreHorizontal size={16} className="animate-pulse text-slate-500" />
                    </div>
                ) : (
                    <p className="leading-relaxed whitespace-pre-wrap break-words">{message.text}</p>
                )}
            </div>
            
            {/* Footer: Timestamp, Copy & Feedback */}
            <div className={`flex items-center gap-3 mt-1.5 px-1 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                <span className="text-[10px] text-slate-600 font-medium">
                    {new Date(message.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </span>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <button 
                        onClick={handleCopy}
                        className="p-1.5 rounded hover:bg-white/10 transition-colors text-slate-600 hover:text-slate-300"
                        title="Copy text"
                    >
                        {copied ? <Check size={14} className="text-secondary" /> : <Copy size={14} />}
                    </button>

                    {!isUser && message.isFinal && (
                        <>
                            <button 
                                onClick={() => {
                                    playInteractionSound('success');
                                    onFeedback(message.id, 'like');
                                }}
                                className={`p-1.5 rounded hover:bg-white/10 transition-colors ${message.feedback === 'like' ? 'text-secondary' : 'text-slate-600 hover:text-slate-400'}`}
                                title="Good translation"
                            >
                                <ThumbsUp size={14} fill={message.feedback === 'like' ? "currentColor" : "none"} />
                            </button>
                            <button 
                                onClick={() => {
                                    playInteractionSound('neutral');
                                    onFeedback(message.id, 'dislike');
                                }}
                                className={`p-1.5 rounded hover:bg-white/10 transition-colors ${message.feedback === 'dislike' ? 'text-red-400' : 'text-slate-600 hover:text-slate-400'}`}
                                title="Bad translation"
                            >
                                <ThumbsDown size={14} fill={message.feedback === 'dislike' ? "currentColor" : "none"} />
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
