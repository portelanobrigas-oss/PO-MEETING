
import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Settings2, RefreshCw, X, AlertCircle, WifiOff, MessageSquare, Trash2, ArrowRight, ShieldCheck, Headphones, Smartphone, Check } from 'lucide-react';
import { GeminiLiveService } from './services/geminiLive';
import LanguageSelector from './components/LanguageSelector';
import AudioVisualizer from './components/AudioVisualizer';
import SettingsModal from './components/SettingsModal';
import MessageBubble from './components/MessageBubble';
import { SUPPORTED_LANGUAGES, GEMINI_VOICES } from './constants';
import { offlineManager } from './services/offlineManager';
import { offlineEngine } from './services/offlineEngine';
import { browserSpeech } from './services/browserSpeech';
import { TranslationMode, Language, ConnectionStatus, ChatMessage } from './types';

const STORAGE_MESSAGES = 'linguaflow_chat_v2';
const STORAGE_CONFIG = 'linguaflow_config_v2';
const LAUNCHED_KEY = 'linguaflow_launched';

function App() {
  const [isLaunched, setIsLaunched] = useState(() => localStorage.getItem(LAUNCHED_KEY) === 'true');
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showSettings, setShowSettings] = useState(false);
  
  const [sourceLang, setSourceLang] = useState<Language>(SUPPORTED_LANGUAGES[1]);
  const [targetLang, setTargetLang] = useState<Language>(SUPPORTED_LANGUAGES[0]);
  const [mode, setMode] = useState<TranslationMode>(TranslationMode.QUICK);
  const [voice, setVoice] = useState<string>('Zephyr');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  // Estado para controlar a confirmação de exclusão
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  
  const [error, setError] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Instanciamos o serviço uma única vez por ciclo de vida
  const liveService = useRef<GeminiLiveService>(new GeminiLiveService());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const triggerHaptic = (type: 'light' | 'medium' | 'success' | 'error' = 'light') => {
    if (!window.navigator.vibrate) return;
    switch(type) {
      case 'light': window.navigator.vibrate(15); break;
      case 'medium': window.navigator.vibrate(30); break;
      case 'success': window.navigator.vibrate([20, 50, 20]); break;
      case 'error': window.navigator.vibrate([50, 100, 50]); break;
    }
  };

  useEffect(() => {
    const savedConfig = localStorage.getItem(STORAGE_CONFIG);
    if (savedConfig) {
      try {
        const config = JSON.parse(savedConfig);
        if (config.sourceLang) setSourceLang(config.sourceLang);
        if (config.targetLang) setTargetLang(config.targetLang);
        if (config.mode) setMode(config.mode);
        if (config.voice) setVoice(config.voice);
        if (config.playbackSpeed) setPlaybackSpeed(config.playbackSpeed);
      } catch (e) { console.error("Error loading config", e); }
    }

    const savedMessages = localStorage.getItem(STORAGE_MESSAGES);
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch (e) { console.error("Error loading messages", e); }
    }
  }, []);

  useEffect(() => {
    const config = { sourceLang, targetLang, mode, voice, playbackSpeed };
    localStorage.setItem(STORAGE_CONFIG, JSON.stringify(config));
  }, [sourceLang, targetLang, mode, voice, playbackSpeed]);

  useEffect(() => {
    localStorage.setItem(STORAGE_MESSAGES, JSON.stringify(messages));
    if (isLaunched) scrollToBottom();
  }, [messages, isLaunched]);

  // Update Gemini Service when speed changes
  useEffect(() => {
    liveService.current.setPlaybackSpeed(playbackSpeed);
  }, [playbackSpeed]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLaunch = async () => {
    triggerHaptic('success');
    
    if (window.aistudio) {
        try {
            const hasKey = await window.aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await window.aistudio.openSelectKey();
            }
        } catch (e) {
            console.warn("AI Studio bridge error", e);
        }
    }
    
    localStorage.setItem(LAUNCHED_KEY, 'true');
    setIsLaunched(true);
  };

  const handleClearHistory = () => {
    if (messages.length === 0) return;

    triggerHaptic('medium');

    if (isConfirmingClear) {
        // Confirmação realizada
        setMessages([]);
        localStorage.removeItem(STORAGE_MESSAGES);
        setIsConfirmingClear(false);
        triggerHaptic('success');
    } else {
        // Primeira etapa: pedir confirmação
        setIsConfirmingClear(true);
        // Resetar se não confirmar em 3 segundos
        setTimeout(() => setIsConfirmingClear(false), 3000);
    }
  };

  const toggleConnection = async () => {
    triggerHaptic('light');
    
    // Desconectar se já estiver conectado
    if (status === 'connected' || status === 'connecting') {
      if (isOffline) {
          browserSpeech.stop();
          window.speechSynthesis.cancel();
          setStatus('disconnected');
          setIsPlayingAudio(false);
      } else {
          await liveService.current.disconnect();
          setStatus('disconnected');
          setIsPlayingAudio(false);
      }
      return;
    }

    setError(null);

    // Modo Offline
    if (isOffline) {
      setStatus('connecting');
      setTimeout(startOfflineSession, 500);
      return;
    }
    
    // Validação de Chave API
    if (!process.env.API_KEY) {
      if (window.aistudio) {
        triggerHaptic('medium');
        setError('Aguardando seleção da chave API...');
        try {
             await window.aistudio.openSelectKey();
        } catch(e) {
             setError("Falha ao abrir seletor de chave.");
        }
        return; // Retorna e espera o usuário clicar novamente após selecionar
      } else {
        triggerHaptic('error');
        setError('Erro crítico: Chave API não injetada no ambiente.');
        return;
      }
    }

    // Tentativa de Conexão
    try {
        await liveService.current.connect(
          sourceLang,
          targetLang,
          mode,
          voice,
          {
            onStatusChange: (s) => setStatus(s),
            onError: (e) => {
                triggerHaptic('error');
                console.error("Connection Error:", e);
                
                // Tratamento específico para erros de API Key
                if (e.toLowerCase().includes("not found") || e.toLowerCase().includes("api key") || e.includes("403")) {
                    setError("Chave API inválida. Redirecionando para seleção...");
                    window.aistudio?.openSelectKey();
                } else {
                    setError(e);
                }
            },
            onAudioData: () => setIsPlayingAudio(true),
            onTranscript: (text, isUser, isFinal) => {
               setMessages(prev => {
                  const newMessages = [...prev];
                  const lastMsg = newMessages[newMessages.length - 1];
                  const role = isUser ? 'user' : 'model';
                  
                  if (lastMsg && lastMsg.role === role && !lastMsg.isFinal) {
                      lastMsg.text = text;
                      lastMsg.isFinal = isFinal;
                      lastMsg.timestamp = Date.now();
                  } else {
                      newMessages.push({
                        id: Date.now().toString(),
                        role,
                        text,
                        isFinal,
                        timestamp: Date.now(),
                        language: isUser ? sourceLang.name : targetLang.name
                      });
                  }
                  return newMessages;
              });
              if (isFinal) setIsPlayingAudio(false);
            }
          }
        );
    } catch (criticalError: any) {
        setStatus('error');
        setError(criticalError?.message || "Falha crítica ao iniciar serviço.");
    }
  };

  const startOfflineSession = () => {
    const sourceStatus = offlineManager.getPackStatus(sourceLang.code);
    const targetStatus = offlineManager.getPackStatus(targetLang.code);

    if (sourceStatus !== 'downloaded' || targetStatus !== 'downloaded') {
      triggerHaptic('error');
      setError(`Baixe os pacotes de ${sourceLang.name} e ${targetLang.name} para usar offline.`);
      setShowSettings(true);
      setStatus('disconnected');
      return;
    }

    setStatus('connected');
    
    if (!browserSpeech.isSupported()) {
        simulateMockOfflineInput();
        return;
    }

    browserSpeech.start(
        sourceLang.code,
        async (inputText) => {
            addMessage(inputText, true, true);
            const translatedText = await offlineEngine.translate(inputText, sourceLang.code, targetLang.code);
            addMessage(translatedText, false, true);
            speakOffline(translatedText, targetLang.code);
        },
        (err) => {
            if (err !== 'no-speech' && err !== 'aborted') {
                setError(`Erro de voz offline: ${err}`);
            }
            setStatus('disconnected');
        },
        () => { if (!isPlayingAudio) {} }
    );
  };

  const speakOffline = (text: string, lang: string) => {
      setIsPlayingAudio(true);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = playbackSpeed; // Use current speed
      const selectedVoiceObj = GEMINI_VOICES.find(v => v.name === voice);
      if (selectedVoiceObj) utterance.pitch = selectedVoiceObj.gender === 'Male' ? 0.9 : 1.1;
      utterance.onend = () => { setIsPlayingAudio(false); setStatus('disconnected'); browserSpeech.stop(); };
      utterance.onerror = () => { setIsPlayingAudio(false); setStatus('disconnected'); browserSpeech.stop(); };
      window.speechSynthesis.speak(utterance);
  };

  const addMessage = (text: string, isUser: boolean, isFinal: boolean) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: isUser ? 'user' : 'model',
      text,
      isFinal,
      timestamp: Date.now(),
      language: isUser ? sourceLang.name : targetLang.name
    }]);
  };

  const handleFeedback = (id: string, feedback: 'like' | 'dislike') => {
    setMessages(prev => prev.map(msg => 
      msg.id === id ? { ...msg, feedback } : msg
    ));
  };

  const simulateMockOfflineInput = () => {
    setError('Reconhecimento de voz não suportado para modo offline neste navegador.');
    setStatus('disconnected');
  };

  const swapLanguages = () => {
    triggerHaptic('light');
    const temp = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(temp);
  };

  if (!isLaunched) {
    return (
      <div className="flex flex-col h-screen items-center justify-between bg-darker p-8 pt-20 animate-in fade-in duration-700">
        <div className="max-w-md w-full text-center flex flex-col items-center">
            <div className="relative mb-8">
                <div className="absolute inset-0 bg-primary/30 blur-[80px] rounded-full"></div>
                <div className="relative w-32 h-32 rounded-[40px] bg-gradient-to-br from-primary via-indigo-600 to-indigo-900 flex items-center justify-center shadow-2xl border border-white/10 overflow-hidden">
                    <RefreshCw size={64} className="text-white animate-spin-slow opacity-80" />
                    <div className="absolute inset-0 bg-white/5 pointer-events-none"></div>
                </div>
            </div>

            <h1 className="text-6xl font-black text-white mb-2 tracking-tighter">
                Lingua<span className="text-primary">Flow</span>
            </h1>
            <p className="text-slate-400 text-lg mb-12 font-medium px-4">
                Interpretação simultânea profissional na palma da sua mão.
            </p>

            <div className="space-y-4 w-full">
                {[
                    { icon: Headphones, title: 'IA Generativa Live', desc: 'Tradução com tom de voz natural.', color: 'text-primary' },
                    { icon: Smartphone, title: 'Android 14 Ready', desc: 'Otimizado para gestos e feedback tátil.', color: 'text-secondary' },
                    { icon: ShieldCheck, title: 'Seguro e Privado', desc: 'Processamento de áudio criptografado.', color: 'text-indigo-400' }
                ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-5 bg-slate-900/40 p-5 pill-button border border-white/5 text-left android-surface shadow-lg">
                        <div className={`p-3 bg-white/5 rounded-2xl ${item.color}`}>
                            <item.icon size={28} />
                        </div>
                        <div>
                            <h3 className="text-white font-bold leading-none mb-1">{item.title}</h3>
                            <p className="text-slate-500 text-sm leading-tight">{item.desc}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>

        <div className="w-full max-w-md pb-8">
            <button 
                onClick={handleLaunch}
                className="pill-button w-full py-6 bg-primary hover:bg-indigo-500 text-white font-black text-xl shadow-2xl shadow-primary/40 flex items-center justify-center gap-3 active:scale-95 transition-all"
            >
                Configurar e Começar
                <ArrowRight size={24} className="animate-bounce-subtle" />
            </button>
            <p className="text-center text-slate-600 text-[10px] uppercase font-bold tracking-[0.3em] mt-6">
                v2.0 • Android Engine 14
            </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen text-white font-sans overflow-hidden bg-darker">
      {showSettings && (
        <SettingsModal 
            onClose={() => setShowSettings(false)} 
            selectedVoice={voice}
            onSelectVoice={(v) => { triggerHaptic('light'); setVoice(v); }}
            playbackSpeed={playbackSpeed}
            onSelectSpeed={(s) => { triggerHaptic('light'); setPlaybackSpeed(s); }}
        />
      )}

      {/* Header Estilo Android 14 */}
      <header className="flex-none relative pt-4 px-6 pb-4 android-surface border-b border-white/5 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => { triggerHaptic('medium'); setIsLaunched(false); localStorage.setItem(LAUNCHED_KEY, 'false'); }}
            className={`w-10 h-10 pill-button flex items-center justify-center shadow-lg ${isOffline ? 'bg-slate-700' : 'bg-gradient-to-br from-primary to-indigo-800'}`}
          >
            {isOffline ? <WifiOff size={20} className="text-slate-400" /> : <RefreshCw size={20} className="text-white" />}
          </button>
          <h1 className="font-black text-xl tracking-tighter">LinguaFlow</h1>
        </div>
        
        <div className="flex items-center gap-2">
           <button 
             onClick={handleClearHistory}
             disabled={messages.length === 0}
             className={`p-3 pill-button transition-all duration-300 disabled:opacity-20 ${
                 isConfirmingClear 
                 ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)]' 
                 : 'bg-slate-800/60 text-slate-400 hover:text-red-400'
             }`}
           >
             {isConfirmingClear ? <Check size={20} className="animate-in zoom-in spin-in-90 duration-300" /> : <Trash2 size={20} />}
           </button>
           <button 
             onClick={() => { triggerHaptic('light'); setShowSettings(true); }}
             className="p-3 bg-slate-800/60 pill-button text-slate-400 hover:text-white relative"
           >
             <Settings2 size={20} />
             {offlineManager.getPackStatus('en-US') === 'update_available' && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-secondary rounded-full border border-darker animate-pulse"></span>
             )}
           </button>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto no-scrollbar px-4 py-6 space-y-4 relative z-0">
        {messages.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 pointer-events-none px-12 opacity-50">
                <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-8 border border-white/5">
                  <MessageSquare size={48} className="text-slate-700" />
                </div>
                <p className="text-center font-black uppercase tracking-widest text-xs">Ponto de Escuta Pronto</p>
                <p className="text-center text-sm mt-3 font-medium opacity-60">
                    Clique no microfone para iniciar a tradução inteligente.
                </p>
            </div>
        )}
        
        {messages.map((msg) => (
            <MessageBubble 
                key={msg.id} 
                message={msg} 
                sourceLang={sourceLang} 
                targetLang={targetLang}
                voiceName={voice}
                onFeedback={(id, f) => { triggerHaptic('light'); handleFeedback(id, f); }}
            />
        ))}
        <div ref={messagesEndRef} className="h-20" />
      </main>

      {/* Error View */}
      {error && (
        <div className="absolute bottom-40 left-6 right-6 bg-red-500/90 text-white p-4 rounded-[28px] flex items-center gap-3 backdrop-blur-3xl animate-in slide-in-from-bottom-4 z-50 shadow-2xl border border-white/20">
          <AlertCircle size={20} className="flex-shrink-0" />
          <span className="text-sm font-bold leading-tight flex-1">{error}</span>
          <button onClick={() => setError(null)} className="p-2 bg-white/10 rounded-full"><X size={16} /></button>
        </div>
      )}

      {/* Bottom Control Surface */}
      <footer className="flex-none relative android-surface border-t border-white/5 p-6 pb-[calc(var(--safe-area-bottom)+12px)] z-20 shadow-2xl">
        <div className="flex items-center gap-3 mb-8">
          <LanguageSelector 
            selected={sourceLang} 
            onSelect={setSourceLang} 
            label={mode === TranslationMode.QUICK ? "DE" : "FALANTE A"}
            disabled={status !== 'disconnected'}
          />
          
          <button 
            onClick={swapLanguages}
            disabled={status !== 'disconnected'}
            className="mt-6 p-4 pill-button bg-slate-800/60 text-slate-400 hover:text-white disabled:opacity-20 shadow-md"
          >
            <RefreshCw size={22} />
          </button>

          <LanguageSelector 
            selected={targetLang} 
            onSelect={setTargetLang} 
            label={mode === TranslationMode.QUICK ? "PARA" : "FALANTE B"}
            disabled={status !== 'disconnected'}
          />
        </div>

        <div className="flex flex-col items-center gap-6">
          <div className="h-8 w-full flex items-center justify-center">
             {(status === 'connected' || isPlayingAudio) && <AudioVisualizer isActive={true} />}
             {status === 'connecting' && <span className="text-[10px] font-black text-primary animate-pulse tracking-[0.4em] uppercase">Conectando...</span>}
          </div>

          <button
            onClick={toggleConnection}
            className={`
              relative w-24 h-24 rounded-[36px] flex items-center justify-center transition-all duration-300 shadow-2xl
              ${status === 'connected' 
                ? 'bg-red-500 hover:bg-red-600 ring-offset-4 ring-offset-darker ring-4 ring-red-500/30' 
                : isOffline 
                    ? 'bg-slate-700 hover:bg-slate-600'
                    : 'bg-primary hover:bg-indigo-500 ring-offset-4 ring-offset-darker ring-4 ring-primary/30'
              }
              ${status === 'connecting' ? 'scale-90 opacity-80' : 'hover:scale-110 active:scale-90'}
            `}
          >
            {status === 'connected' ? (
              <MicOff size={40} className="text-white" />
            ) : isOffline ? (
                <WifiOff size={40} className="text-slate-300" />
            ) : (
              <Mic size={40} className="text-white" />
            )}
            
            {status === 'connected' && (
              <span className="absolute inset-0 rounded-[36px] border-4 border-red-500 animate-ping opacity-20"></span>
            )}
            {isPlayingAudio && (
               <span className="absolute -inset-2 rounded-[40px] border-2 border-secondary/50 animate-pulse"></span>
            )}
          </button>
          
          <div className="flex bg-slate-900/40 p-1 pill-button border border-white/5 mb-2">
              <button 
                  onClick={() => { triggerHaptic('light'); status === 'disconnected' && setMode(TranslationMode.QUICK); }}
                  className={`px-4 py-2 pill-button text-[10px] font-black uppercase tracking-widest ${mode === TranslationMode.QUICK ? 'bg-primary text-white shadow-lg' : 'text-slate-500'}`}
              >
                  Direto
              </button>
              <button 
                  onClick={() => { triggerHaptic('light'); status === 'disconnected' && setMode(TranslationMode.CONVERSATION); }}
                  className={`px-4 py-2 pill-button text-[10px] font-black uppercase tracking-widest ${mode === TranslationMode.CONVERSATION ? 'bg-secondary text-white shadow-lg' : 'text-slate-500'}`}
              >
                  Conv
              </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
