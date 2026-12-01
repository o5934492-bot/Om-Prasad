import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Leaf,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { ChatLanguage, FarmerProfile, Language } from '../../types/agri';
import { getLanguageBcp47 } from '../../data/translations';
import { getAuthToken } from '../../utils/apiClient';
import { ChatLanguageOptGroups } from '../common/LanguageOptGroups';

interface AaravTalkingViewProps {
  user: FarmerProfile;
  language: Language;
}

interface AaravExchange {
  id: string;
  role: 'user' | 'aarav';
  text: string;
  latencyMs?: number;
  streaming?: boolean;
}

const QUICK_SCENARIOS = [
  'Yellowing leaves & curled tips in 30-day paddy — organic prevention?',
  'गेहूं में पीला रतुआ (Yellow Rust) के लक्षण दिख रहे हैं — तुरंत और जैविक उपाय बताएं',
  'Tomato early blight spots after rain — step-by-step organic spray',
  'Cotton whitefly attack — best IPM & neem oil choices',
];

function cleanForSpeech(markdownText: string): string {
  return markdownText
    .replace(/[#*_`>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const AaravTalkingView: React.FC<AaravTalkingViewProps> = ({ user, language }) => {
  const prefersReduced = useReducedMotion();
  const [talkLang, setTalkLang] = useState<ChatLanguage>(language);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [messages, setMessages] = useState<AaravExchange[]>([
    {
      id: 'aarav-welcome',
      role: 'aarav',
      text:
        `Namaste ${user.name}! Main hoon **Krishi Guru Aarav**, aapka KISAN SETU field advisor.\n\n` +
        `### Top Symptoms & Context Ready\n` +
        `- Watching your **${user.district}, ${user.state}** climate and **${user.soilType || 'Loamy'}** soil.\n` +
        `### Best Immediate Choices\n` +
        `- Tap the microphone button and speak in Hindi, English, or any regional language — or choose a crop concern below.\n` +
        `### Step-by-Step Prevention\n` +
        `- Share plant age, leaf color, and recent irrigation or rainfall for razor-sharp guidance.\n` +
        `### Organic & Natural Methods\n` +
        `- Every answer prioritizes zero-residue organic bio-inputs like Neem oil, Trichoderma, Panchagavya, and Jeevamrut first.`,
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const speakResponse = (rawText: string) => {
    if (!autoSpeak || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = cleanForSpeech(rawText);
    if (!cleaned) return;
    const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
    utterance.lang = getLanguageBcp47(talkLang);
    utterance.rate = 1.03;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const toggleVoiceMic = () => {
    setError(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Please type your crop question below.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = getLanguageBcp47(talkLang);
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(transcript.trim());
    };
    recognition.onerror = (ev: any) => {
      setIsListening(false);
      if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setError(`Voice capture error: ${ev.error}`);
      }
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const sendToAarav = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    stopSpeaking();
    setInput('');

    const userMsgId = `u-${Date.now()}`;
    const aaravMsgId = `a-${Date.now() + 1}`;
    const startPerf = performance.now();

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: trimmed },
      { id: aaravMsgId, role: 'aarav', text: '', streaming: true },
    ]);
    setIsStreaming(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let fullReply = '';
    let firstChunkMeasured = false;

    try {
      const token = getAuthToken();
      const historyPayload = messages
        .filter((m) => m.id !== 'aarav-welcome')
        .slice(-6)
        .map((m) => ({
          role: m.role === 'aarav' ? 'assistant' : 'user',
          text: m.text,
        }));

      const res = await fetch('/api/ai/aarav-talk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          chatLanguage: talkLang,
          history: historyPayload,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `Krishi Guru Aarav request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error('Streaming response body was unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const lines = evt.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const payloadRaw = line.slice(5).trim();
            if (!payloadRaw) continue;
            try {
              const parsed = JSON.parse(payloadRaw);
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (typeof parsed.chunk === 'string' && parsed.chunk.length > 0) {
                if (!firstChunkMeasured) {
                  firstChunkMeasured = true;
                  setLastLatencyMs(Math.round(performance.now() - startPerf));
                }
                fullReply += parsed.chunk;
                setMessages((prev) =>
                  prev.map((m) => (m.id === aaravMsgId ? { ...m, text: fullReply } : m)),
                );
              }
            } catch (parseErr: any) {
              if (parseErr?.message && !parseErr.message.includes('JSON')) {
                throw parseErr;
              }
            }
          }
        }
      }

      const totalMs = Math.round(performance.now() - startPerf);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aaravMsgId
            ? { ...m, text: fullReply || 'Please ask again with your crop name and symptoms.', streaming: false, latencyMs: totalMs }
            : m,
        ),
      );
      if (fullReply) {
        speakResponse(fullReply);
      }
    } catch (err: any) {
      if (!controller.signal.aborted) {
        setError(err?.message || 'Krishi Guru Aarav could not answer right now.');
        setMessages((prev) => prev.filter((m) => m.id !== aaravMsgId || m.text.length > 0));
      }
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Voice Avatar Card */}
      <div className="rounded-3xl border border-[#C89F47]/35 bg-[#0C241C] p-5 sm:p-6 text-[#FAF9F4] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {/* Animated Indian Krishi Advisor Emblem */}
            <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
              {(isSpeaking || isStreaming || isListening) && !prefersReduced && (
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-[#E5C77B]"
                  animate={{ scale: [1, 1.26, 1], opacity: [0.85, 0.15, 0.85] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              <div className="h-14 w-14 rounded-full border-2 border-[#E5C77B] bg-gradient-to-br from-[#1B4A38] to-[#0C241C] flex items-center justify-center shadow-lg">
                <Leaf className="w-7 h-7 text-[#E5C77B]" />
              </div>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E5C77B]">
                <Zap className="w-3.5 h-3.5" />
                <span>Fast-Stream Indian Agronomy Voice Advisor</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                Krishi Guru Aarav — Live AI Talking
              </h1>
              <p className="text-xs text-[#DCE8D5]/85">
                Trained for rapid, crystal-clear answers: Symptoms, Best Choices, Step-by-Step Prevention &amp; Organic Remedies.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastLatencyMs !== null && (
              <span className="rounded-lg border border-[#5EEAD4]/35 bg-[#5EEAD4]/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#5EEAD4]">
                First token: {lastLatencyMs} ms
              </span>
            )}

            <select
              aria-label="Aarav voice and response language"
              value={talkLang}
              onChange={(e) => setTalkLang(e.target.value as ChatLanguage)}
              className="rounded-xl border border-[#E5C77B]/35 bg-[#133427] px-3 py-2 text-xs font-semibold text-[#FAF9F4] cursor-pointer"
            >
              <ChatLanguageOptGroups />
            </select>

            <button
              type="button"
              onClick={() => {
                if (isSpeaking) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                autoSpeak
                  ? 'border-[#E5C77B] bg-[#E5C77B] text-[#0C241C]'
                  : 'border-[#FAF9F4]/25 bg-white/10 text-[#FAF9F4]'
              }`}
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{autoSpeak ? 'Voice Output: ON' : 'Voice Output: Muted'}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#C86D44]/40 bg-[#C86D44]/12 px-4 py-2.5 text-xs font-medium text-[#8B4722]"
        >
          {error}
        </div>
      )}

      {/* Conversation Stream */}
      <div className="rounded-3xl border border-[#133427]/15 bg-white shadow-xs overflow-hidden flex flex-col">
        <div
          ref={scrollRef}
          className="h-[430px] overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#FAF9F4]/60"
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3.5 text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#133427] text-[#FAF9F4] rounded-br-sm'
                      : 'bg-white border border-[#133427]/15 text-[#1E2822] rounded-bl-sm shadow-xs'
                  }`}
                >
                  {!isUser && (
                    <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-[#133427]/10 pb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#133427]">
                        <Sparkles className="w-3.5 h-3.5 text-[#9E7827]" />
                        Krishi Guru Aarav
                      </span>
                      <div className="flex items-center gap-2">
                        {msg.latencyMs && (
                          <span className="font-mono text-[10px] text-[#277D71]">
                            {(msg.latencyMs / 1000).toFixed(2)}s
                          </span>
                        )}
                        {!msg.streaming && msg.text && (
                          <button
                            type="button"
                            onClick={() => speakResponse(msg.text)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#133427]/15 px-2 py-0.5 text-[10px] font-semibold text-[#133427] hover:bg-[#DCE8D5]/55 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="whitespace-pre-wrap space-y-1.5">
                    {msg.text || (msg.streaming ? 'Krishi Guru Aarav is thinking...' : '')}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Prompts */}
        <div className="border-t border-[#133427]/10 bg-white px-4 py-2.5 flex flex-wrap gap-2">
          {QUICK_SCENARIOS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isStreaming}
              onClick={() => void sendToAarav(q)}
              className="rounded-lg border border-[#133427]/15 bg-[#FAF9F4] px-2.5 py-1 text-[11px] font-medium text-[#133427] hover:bg-[#DCE8D5]/60 disabled:opacity-50 cursor-pointer text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Talk / Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendToAarav(input);
          }}
          className="border-t border-[#133427]/12 bg-white p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
        >
          <button
            type="button"
            onClick={toggleVoiceMic}
            aria-label={isListening ? 'Stop voice recording' : 'Speak to Krishi Guru Aarav'}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              isListening
                ? 'bg-[#C86D44] text-white animate-pulse'
                : 'border border-[#133427]/20 bg-[#DCE8D5]/60 text-[#133427] hover:bg-[#DCE8D5]'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{isListening ? 'Listening...' : 'Speak'}</span>
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Aarav about symptoms, prevention, organic sprays, seeds or mandi timing..."
            className="flex-1 min-w-[200px] rounded-xl border border-[#133427]/20 bg-[#FAF9F4] px-3.5 py-2.5 text-sm focus:border-[#133427] focus:outline-none"
          />

          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133427] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#E5C77B] hover:bg-[#0C241C] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{isStreaming ? 'Answering...' : 'Ask Aarav'}</span>
          </button>
        </form>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#1E2822]/70">
        <ShieldCheck className="w-4 h-4 text-[#2E7D5B] shrink-0" />
        <span>
          Organic &amp; natural preventive agronomy prioritized first. Verify acute chemical doses with your district KVK officer before spraying.
        </span>
      </div>
    </div>
  );
};
