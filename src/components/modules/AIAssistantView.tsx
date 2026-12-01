import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  Bookmark,
  Flag,
  ImagePlus,
  Brain,
  Trash2,
  Zap,
  Globe,
} from 'lucide-react';
import type { ChatLanguage, FarmerProfile, Language } from '../../types/agri';
import { getLanguageBcp47, getTranslations } from '../../data/translations';
import { SUPPORTED_LANGUAGES } from '../../utils/agriLogic';
import { getAuthToken } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';
import { ChatLanguageOptGroups } from '../common/LanguageOptGroups';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreview?: string;
  model?: string;
  thinkingLevel?: string;
  disclaimer?: string;
  saved?: boolean;
  reported?: boolean;
  isError?: boolean;
}

interface AIAssistantViewProps {
  user: FarmerProfile;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
}

const SAMPLE_QUESTIONS = [
  'Which crop is best for my land this season?',
  'मेरी गेहूँ की पत्तियाँ 21 दिन में पीली क्यों पड़ रही हैं?',
  'When should I irrigate if light rain is forecast?',
  'How can I set a fair direct market price for Basmati rice?',
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    if (trimmed === '***' || trimmed === '---') {
      return <hr key={lineIdx} className="my-2 border-[#1F4D3A]/15" />;
    }
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : line;
    const parts = content.split(/(\*\*[^*]+\*\*)/g);
    const renderedParts = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={pIdx} className="font-semibold text-[#1F4D3A]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 pl-1">
          <span className="text-[#6DAB72] font-bold">•</span>
          <span>{renderedParts}</span>
        </div>
      );
    }
    if (!trimmed) {
      return <div key={lineIdx} className="h-2" />;
    }
    return <p key={lineIdx}>{renderedParts}</p>;
  });
}

function loadSavedMessages(userId: string): ChatMessage[] {
  try {
    const raw =
      localStorage.getItem(`kisansetu_chat_${userId}`) ||
      localStorage.getItem(`agosmart_chat_${userId}`) ||
      localStorage.getItem(`agronova_chat_${userId}`) ||
      localStorage.getItem(`agrinexa_chat_${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  user,
  language,
  onChangeLanguage,
}) => {
  const t = getTranslations(language);
  const prefersReduced = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages(user.id));
  const [chatLanguage, setChatLanguage] = useState<ChatLanguage>('auto');
  const [input, setInput] = useState('');
  const [deepThinking, setDeepThinking] = useState(false); // Fast LOW thinking by default for speed
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const recognitionRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevUserIdRef = useRef<string>(user.id);

  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (prevUserIdRef.current !== user.id) {
      prevUserIdRef.current = user.id;
      setMessages(loadSavedMessages(user.id));
      return;
    }
    try {
      localStorage.setItem(`kisansetu_chat_${user.id}`, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
    endRef.current?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [messages, user.id, prefersReduced]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoiceError(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.82);
      setImageFile({
        base64: compressed.base64,
        mimeType: compressed.mimeType,
        preview: compressed.base64,
      });
    } catch (err: any) {
      setVoiceError(err?.message || 'Could not process the selected photo.');
    }
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (!speechRecognitionSupported) {
      setVoiceError('Voice recognition is not supported in this browser. Please type your question.');
      return;
    }

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SpeechRec();
    const effectiveCode = chatLanguage === 'auto' ? language : chatLanguage;
    rec.lang = getLanguageBcp47(effectiveCode);
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsRecording(false);
    };
    rec.onerror = (ev: any) => {
      setVoiceError(`Microphone error: ${ev.error || 'Permission denied'}`);
      setIsRecording(false);
    };
    rec.onend = () => setIsRecording(false);

    recognitionRef.current = rec;
    setIsRecording(true);
    rec.start();
  };

  const speakText = (text: string) => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const effective = chatLanguage === 'auto' ? language : chatLanguage;
    utter.lang = getLanguageBcp47(effective);
    window.speechSynthesis.speak(utter);
  };

  const handleSend = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query && !imageFile) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query || 'Uploaded crop image for review',
      imagePreview: imageFile?.preview,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    const attached = imageFile;
    setImageFile(null);
    setLoading(true);

    const modelMsgId = `m-${Date.now()}`;

    try {
      const token = getAuthToken();
      const response = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: query,
          language: chatLanguage,
          deepThinking,
          imageBase64: attached?.base64,
          mimeType: attached?.mimeType,
          history: nextMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody?.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamStarted = false;
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const dataLine = evt
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6));

          if (payload.error) {
            throw new Error(payload.error);
          }

          if (payload.chunk) {
            accumulated += payload.chunk;
            if (!streamStarted) {
              streamStarted = true;
              setLoading(false);
              setMessages((prev) => [
                ...prev,
                {
                  id: modelMsgId,
                  role: 'model',
                  text: accumulated,
                },
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === modelMsgId ? { ...m, text: accumulated } : m)),
              );
            }
          }

          if (payload.done) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === modelMsgId
                  ? {
                      ...m,
                      model: payload.model,
                      thinkingLevel: payload.thinkingLevel,
                      disclaimer: payload.disclaimer,
                    }
                  : m,
              ),
            );
          }
        }
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: err.message || 'Unable to reach KISAN SETU right now.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = (id: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, saved: !m.saved } : m)));
  };

  const flagMessage = (id: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, reported: true } : m)));
  };

  const visibleMessages = savedOnly ? messages.filter((m) => m.saved) : messages;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">{t.aiAssistantTitle}</h1>
          <p className="text-xs text-[#27332C]/75">
            Fast real-time streaming · Auto-answers in any language · {user.district}, {user.state}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDeepThinking((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              deepThinking
                ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                : 'border-[#1F4D3A]/20 bg-white text-[#1F4D3A]'
            }`}
          >
            {deepThinking ? <Brain className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5 text-[#6DAB72]" />}
            <span>{deepThinking ? 'Deep Reasoning: HIGH' : 'Speed Mode: Fast'}</span>
          </button>

          <div className="inline-flex items-center gap-1 rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-1.5">
            <Globe className="w-3.5 h-3.5 text-[#1F4D3A]" />
            <select
              aria-label="Assistant language"
              value={chatLanguage}
              onChange={(e) => {
                const val = e.target.value as ChatLanguage;
                setChatLanguage(val);
                if (SUPPORTED_LANGUAGES.includes(val as Language)) {
                  onChangeLanguage(val as Language);
                }
              }}
              className="bg-transparent text-xs font-semibold text-[#1F4D3A] focus:outline-none"
            >
              <ChatLanguageOptGroups />
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              savedOnly ? 'border-[#8B674A] bg-[#8B674A] text-white' : 'border-[#1F4D3A]/20 bg-white text-[#1F4D3A]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              aria-label="Clear chat history"
              className="rounded-lg border border-[#1F4D3A]/20 bg-white p-1.5 text-[#27332C]/70 hover:text-[#C9784A] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {visibleMessages.length === 0 ? (
            <div className="py-8 text-center max-w-lg mx-auto">
              <p className="font-display text-base font-bold text-[#1F4D3A]">
                Ask KISAN SETU in any language — get instant streaming answers
              </p>
              <p className="mt-1 text-xs text-[#27332C]/70">
                Type or speak in English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Punjabi, Spanish, Arabic, or any language.
              </p>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="rounded-xl border border-[#1F4D3A]/15 bg-[#F8F6EF]/70 p-3 text-xs font-medium text-[#1F4D3A] hover:border-[#6DAB72] hover:bg-[#DCE8D5]/40 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            visibleMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#1F4D3A] text-white'
                      : msg.isError
                        ? 'bg-[#C9784A]/15 border border-[#C9784A]/40 text-[#8B4722]'
                        : 'bg-[#F8F6EF] border border-[#1F4D3A]/12 text-[#27332C]'
                  }`}
                >
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Attached crop photo"
                      className="mb-2 max-h-40 rounded-lg object-cover"
                    />
                  )}
                  <div className="space-y-1">
                    {msg.role === 'model' && !msg.isError ? renderFormattedText(msg.text) : (
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                    )}
                  </div>

                  {msg.role === 'model' && !msg.isError && msg.disclaimer && (
                    <div className="mt-3 pt-2 border-t border-[#1F4D3A]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8B674A]">
                      <span>{msg.disclaimer}</span>
                      <div className="flex items-center gap-2">
                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() => speakText(msg.text)}
                            aria-label="Listen to response"
                            className="inline-flex items-center gap-1 hover:text-[#1F4D3A] cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Listen</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSave(msg.id)}
                          className={`inline-flex items-center gap-1 cursor-pointer ${
                            msg.saved ? 'text-[#1F4D3A] font-semibold' : 'hover:text-[#1F4D3A]'
                          }`}
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>{msg.saved ? 'Saved' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => flagMessage(msg.id)}
                          className="inline-flex items-center gap-1 hover:text-[#C9784A] cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{msg.reported ? 'Reported' : 'Report'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))
          )}

          {/* 3 Bouncing Dots before first token streams */}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[#F8F6EF] border border-[#1F4D3A]/12 px-4 py-3 flex items-center gap-2">
                <div className="flex items-center gap-1" aria-label="KISAN SETU is responding">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 rounded-full bg-[#1F4D3A]"
                      animate={prefersReduced ? undefined : { y: [0, -5, 0] }}
                      transition={{ duration: 0.6, repeat: Infinity, delay: dot * 0.15 }}
                    />
                  ))}
                </div>
                <span className="text-xs text-[#27332C]/70">
                  {deepThinking ? 'Deep agronomy reasoning...' : 'Streaming fast response...'}
                </span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <div className="border-t border-[#1F4D3A]/12 p-4 bg-[#F8F6EF]/50 rounded-b-2xl space-y-2">
          {voiceError && <p className="text-xs text-[#C9784A]">{voiceError}</p>}

          {isRecording && (
            <div className="flex items-center gap-2 rounded-lg bg-[#DCE8D5]/70 px-3 py-2 text-xs font-medium text-[#1F4D3A]">
              <span>Listening ({chatLanguage.toUpperCase()})...</span>
              <div className="flex items-center gap-1 h-4" aria-hidden="true">
                {[0.4, 0.9, 0.6, 1, 0.5, 0.8].map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-1 rounded-full bg-[#1F4D3A]"
                    animate={prefersReduced ? undefined : { height: ['4px', `${Math.round(h * 16)}px`, '4px'] }}
                    transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.1 }}
                  />
                ))}
              </div>
            </div>
          )}

          {imageFile && (
            <div className="flex items-center gap-2 text-xs text-[#1F4D3A]">
              <img src={imageFile.preview} alt="Selected preview" className="h-10 w-10 rounded object-cover" />
              <span>Compressed photo attached</span>
              <button
                type="button"
                onClick={() => setImageFile(null)}
                className="text-[#C9784A] hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-center gap-2"
          >
            <label
              title="Attach crop photo"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#1F4D3A]/20 bg-white text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
              <input type="file" accept="image/*" onChange={(e) => void handleImageSelect(e)} className="hidden" />
            </label>

            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={isRecording ? 'Stop voice recording' : 'Start voice input'}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                isRecording
                  ? 'border-[#C9784A] bg-[#C9784A] text-white ring-2 ring-[#C9784A]/35'
                  : 'border-[#133427]/20 bg-white text-[#133427] hover:bg-[#DCE8D5]/50'
              }`}
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in any language (Hindi, English, Bengali, Tamil, Spanish...)"
              className="flex-1 rounded-lg border border-[#1F4D3A]/20 bg-white px-3.5 py-2.5 text-sm focus:border-[#1F4D3A] focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading || (!input.trim() && !imageFile)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1F4D3A] px-4 text-sm font-semibold text-white hover:bg-[#163829] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
