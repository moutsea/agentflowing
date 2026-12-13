import { useAgentChat } from "@cloudflare/ai-chat/react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import {
  ArrowUp,
  AudioLines,
  BookOpen,
  Check,
  CircleStop,
  Copy,
  Download,
  ImagePlus,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  PhoneOff,
  Plus,
  Sparkles,
  Volume2,
  Wrench,
  X,
} from "lucide-react";
import { useAgent } from "agents/react";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { authClient } from "../auth-client";
import { apiRequest } from "../lib/api";

type ChatDetail = {
  id: string;
  title: string;
  status: "active" | "archived";
  updatedAt: string;
  agentId: string;
  agentName: string;
  agentDescription: string;
  model: string;
  creditCost: number;
};

type ChatSummary = {
  id: string;
  title: string;
  updatedAt?: string;
};

type Attachment = {
  id: string;
  name: string;
  contentType: string;
  size: number;
};

const suggestions = [
  "Вспомним тёплую историю из детства",
  "Запишем рассказ о родителях или бабушке",
  "Собери мои ответы в красивую главу книги",
];

function MessagePart({ part, isUser }: { part: UIMessage["parts"][number]; isUser: boolean }) {
  if (part.type === "text") {
    return (
      <div
        style={
          isUser
            ? {
                background: "#ffffff",
                color: "#18181b",
                padding: "12px 16px",
                borderRadius: "20px 20px 4px 20px",
                boxShadow: "0 2px 10px rgba(30, 58, 138, 0.06)",
                fontSize: "15.5px",
                lineHeight: 1.5,
                maxWidth: "82%",
                alignSelf: "flex-end",
                whiteSpace: "pre-wrap",
              }
            : {
                background: "transparent",
                color: "#111827",
                padding: "4px 2px",
                fontSize: "16px",
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
              }
        }
      >
        {part.text}
      </div>
    );
  }
  if (isToolUIPart(part)) {
    return (
      <div className="tool-card">
        <span>
          <Wrench size={14} /> {getToolName(part)}
        </span>
        <strong>{part.state === "output-available" ? "Готово" : "Выполняется"}</strong>
      </div>
    );
  }
  return null;
}
export function AgentPage() {
  const { chatId = "" } = useParams();
  const [chat, setChat] = useState<ChatDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    void apiRequest<{ data: ChatDetail }>(`/api/chats/${encodeURIComponent(chatId)}`)
      .then(({ data }) => {
        if (active) setChat(data);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Не удалось открыть беседу");
      });
    return () => {
      active = false;
    };
  }, [chatId]);

  if (error) {
    return (
      <div className="route-state" style={{ background: "linear-gradient(180deg, #e8f4ff 0%, #f3efff 100%)", minHeight: "100vh" }}>
        <strong>Беседа недоступна</strong>
        <p>{error}</p>
        <Link className="button button-dark" to="/">
          На главную
        </Link>
      </div>
    );
  }
  if (!chat) {
    return (
      <div className="route-state" style={{ background: "linear-gradient(180deg, #e8f4ff 0%, #f3efff 100%)", minHeight: "100vh" }}>
        <span className="route-loader" />
        <strong>Открываем беседу…</strong>
        <p>Подключаем личного помощника</p>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="route-state" style={{ background: "linear-gradient(180deg, #e8f4ff 0%, #f3efff 100%)", minHeight: "100vh" }}>
          <span className="route-loader" />
          <strong>Открываем беседу…</strong>
        </div>
      }
    >
      <AgentConversation key={chat.id} chat={chat} />
    </Suspense>
  );
}

function AgentConversation({ chat }: { chat: ChatDetail }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [user, setUser] = useState<{ name?: string; email?: string } | null>(null);
  useEffect(() => {
    void authClient.getSession().then((res: any) => setUser(res?.data?.user ?? null)).catch(() => {});
  }, []);

  const signOut = async () => {
    await authClient.signOut();
    navigate("/");
  };

  const searchParams = new URLSearchParams(location.search);
  const initialQueryRef = useRef(searchParams.get("q") ?? "");
  const initialVoiceRef = useRef(searchParams.get("voice") === "1");
  const autoSentRef = useRef(false);

  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState("");
  const [savedMessageId, setSavedMessageId] = useState("");
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<string[]>([]);
  const [uploadedPhotoName, setUploadedPhotoName] = useState("");
  const [showPlusMenu, setShowPlusMenu] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatSummary[]>([]);

  const [bookOpen, setBookOpen] = useState(false);
  const [bookMode, setBookMode] = useState(false);
  const [bookChapters, setBookChapters] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`family_book_${chat.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [voiceCallOpen, setVoiceCallOpen] = useState(() => initialVoiceRef.current);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callBanner, setCallBanner] = useState("");

  const voiceCallRef = useRef(voiceCallOpen);
  const bookModeRef = useRef(bookMode);
  const recognitionRef = useRef<any>(null);
  const lastSpokenIdRef = useRef("");
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const previousStatus = useRef<string>("ready");

  useEffect(() => {
    voiceCallRef.current = voiceCallOpen;
  }, [voiceCallOpen]);

  useEffect(() => {
    bookModeRef.current = bookMode;
  }, [bookMode]);

  useEffect(() => {
    try {
      localStorage.setItem(`family_book_${chat.id}`, JSON.stringify(bookChapters));
    } catch {}
  }, [bookChapters, chat.id]);

  useEffect(() => {
    if (!menuOpen) return;
    void apiRequest<{ data: ChatSummary[] }>("/api/chats")
      .then(({ data }) => setChatHistory(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [menuOpen]);

  const addToBook = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setBookChapters((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
  }, []);

  const agent = useAgent({
    agent: "MonetizedAgent",
    name: chat.id,
    onOpen: useCallback(() => setConnected(true), []),
    onClose: useCallback(() => setConnected(false), []),
  });

  const { messages, sendMessage, stop, status, error } = useAgentChat({
    agent,
    experimental_throttle: 80,
  });
  const isStreaming = status === "streaming" || status === "submitted";

  const getMessageText = (message: UIMessage) =>
    message.parts
      .filter((part): part is Extract<typeof part, { type: "text" }> => part.type === "text")
      .map((part) => part.text)
      .join("\n");

  const handleVoiceOrTextCommand = useCallback(
    (spokenText: string) => {
      const lower = spokenText.toLowerCase();
      if (lower.includes("выключи режим книги") || lower.includes("останови запись") || lower.includes("хватит записывать")) {
        setBookMode(false);
        return;
      }
      if (lower.includes("включи режим книги") || lower.includes("записывай в книгу") || lower.includes("начни книгу")) {
        setBookMode(true);
      }
      if (lower.includes("сохрани это в книгу") || lower.includes("запиши это в книгу")) {
        const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
        if (lastAssistant) addToBook(getMessageText(lastAssistant));
      }
    },
    [addToBook, messages],
  );
       const speakText = useCallback((text: string, resumeAfter = false) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const chunks = text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (chunks.length === 0) return;

    let idx = 0;
    const speakNext = () => {
      if (idx >= chunks.length) {
        setIsSpeaking(false);
        
      if (resumeAfter && voiceCallRef.current) {
        window.setTimeout(() => {
          startListeningRef.current();
        }, 250);
      }
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    utterance.lang = "ru-RU";
    const voices = window.speechSynthesis.getVoices();
    const ruVoice = voices.find((v) => v.lang.toLowerCase().startsWith("ru"));
    if (ruVoice) utterance.voice = ruVoice;
    utterance.rate = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      idx += 1;
      speakNext();
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      if (resumeAfter && voiceCallRef.current) {
        window.setTimeout(() => startListeningRef.current(), 250);
      }
    };
    window.speechSynthesis.speak(utterance);
  };

  window.setTimeout(speakNext, 60);
}, []);

const startListeningRef = useRef<() => void>(() => {});

const startListening = useCallback(async () => {
  if (typeof window === "undefined") return;

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    const unlock = new SpeechSynthesisUtterance(" ");
    unlock.volume = 0;
    window.speechSynthesis.speak(unlock);
  }

  if (recognitionRef.current) {
    try {
      recognitionRef.current.stop();
    } catch {}
    recognitionRef.current = null;
    setIsListening(false);
    return;
  }

  // Принудительно вызываем системный запрос Chrome на доступ к микрофону
  try {
    if (navigator.mediaDevices?.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    }
  } catch {
    setCallBanner("Нажмите на значок замка в адресной строке -> Разрешения -> Включите Микрофон.");
    return;
  }

  const SpeechRecognitionAPI =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  if (!SpeechRecognitionAPI) {
    setCallBanner("Голосовой ввод не поддерживается. Откройте сайт в Google Chrome.");
    return;
  }

  try {
    setCallBanner("");
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "ru-RU";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => {
      setIsListening(true);
      setCallBanner("Слушаю вас... Говорите");
    };

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      const preview = (finalTranscript || interim).trim();
      if (preview) {
        setCallBanner(`Вы говорите: «${preview}»`);
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      recognitionRef.current = null;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setCallBanner("Разрешите доступ к микрофону в браузере (значок замка вверху).");
      } else if (event.error === "no-speech") {
        setCallBanner("Вас не было слышно. Нажмите на микрофон ещё раз.");
      } else {
        setCallBanner("Не удалось распознать речь. Нажмите на микрофон снова.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const text = finalTranscript.trim();
      if (!text) return;

      setCallBanner(`Вы сказали: «${text}»`);
      handleVoiceOrTextCommand(text);
      if (voiceCallRef.current) {
        void sendMessage({ role: "user", parts: [{ type: "text", text }] });
      } else {
        setInput((prev) => (prev ? `${prev} ${text}` : text));
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  } catch {
    setIsListening(false);
    setCallBanner("Не удалось запустить микрофон. Попробуйте обновить страницу.");
  }
}, [handleVoiceOrTextCommand, sendMessage]);

useEffect(() => {
  startListeningRef.current = startListening;
}, [startListening]);

useEffect(() => {
  if (!voiceCallOpen) {
    setCallSeconds(0);
    setCallBanner("");
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    return;
  }

    const timer = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [voiceCallOpen]);

    useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
    if (previousStatus.current !== "ready" && status === "ready") {
      const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
      if (lastAssistant && lastAssistant.id !== lastSpokenIdRef.current) {
        lastSpokenIdRef.current = lastAssistant.id;
        const text = getMessageText(lastAssistant);
        if (bookModeRef.current && text) addToBook(text);
        if (voiceCallRef.current && text) speakText(text, true);
      }
    }
    previousStatus.current = status;
  }, [addToBook, messages, speakText, status]);

  useEffect(() => {
    if (!connected || autoSentRef.current) return;
    const initialText = initialQueryRef.current.trim();
    if (initialText) {
      autoSentRef.current = true;
      handleVoiceOrTextCommand(initialText);
      void sendMessage({ role: "user", parts: [{ type: "text", text: initialText }] });
    }
  }, [connected, handleVoiceOrTextCommand, sendMessage]);

    const [photoDescription, setPhotoDescription] = useState("");
    const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if ((!text && selectedAttachmentIds.length === 0) || isStreaming) return;
    setInput("");
    setUploadedPhotoName("");
    setSelectedAttachmentIds([]);
    const desc = photoDescription;
    setPhotoDescription("");
    if (text) handleVoiceOrTextCommand(text);

    const finalPrompt = desc
      ? `${text || "Посмотри на это фото и задай вопрос для моей книги воспоминаний."}\n\n[Прикреплённое фото: ${desc}]`
      : text;

    await sendMessage({ role: "user", parts: [{ type: "text", text: finalPrompt }] });
  };

  const handlePhotoPick = async (files: FileList | null) => {
    const file = files?.[0];
    setShowPlusMenu(false);
    if (!file) return;
    setUploadedPhotoName(`Анализирую фото: ${file.name}…`);
    setSelectedAttachmentIds([file.name]);

    if (file.type.startsWith("image/")) {
      try {
        const form = new FormData();
        form.append("image", file);
        const res = await fetch("/api/media/describe", {
          method: "POST",
          body: form,
          credentials: "same-origin",
        });
        const json = (await res.json().catch(() => ({}))) as { data?: { description?: string } };
        const desc = (json?.data?.description ?? "").trim();
        if (desc) {
          setPhotoDescription(desc);
          setUploadedPhotoName(`Фото готово: ${file.name}`);
          return;
        }
      } catch {}
    }
    setUploadedPhotoName(file.name);
  };
    const copyMessage = async (message: UIMessage) => {
    const text = getMessageText(message);
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedMessageId(message.id);
    window.setTimeout(() => setCopiedMessageId(""), 2000);
  };

  const handleSaveToBookButton = (message: UIMessage) => {
    addToBook(getMessageText(message));
    setSavedMessageId(message.id);
    window.setTimeout(() => setSavedMessageId(""), 2000);
  };

  const downloadBookFile = () => {
    const blob = new Blob([bookChapters.join("\n\n---\n\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${chat.title || "kniga-vospominaniy"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;


 if (voiceCallOpen) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: "linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%)",
          color: "#ffffff",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "28px 20px 84px",
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        <div>
          <div style={{ fontSize: "13px", opacity: 0.7 }}>{formatTime(callSeconds)}</div>
          <h2 style={{ fontSize: "22px", margin: "6px 0" }}>Голосовой диалог</h2>
          <p style={{ fontSize: "14px", opacity: 0.85, margin: 0 }}>
            {isSpeaking ? "Помощник отвечает…" : isListening ? "Слушаю вас…" : "Нажмите на микрофон"}
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
          <button
            type="button"
            onClick={() => void startListening()}
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              border: "none",
              background: isListening ? "#2563eb" : "rgba(255,255,255,0.16)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: isListening ? "0 0 40px rgba(37,99,235,0.65)" : "none",
            }}
          >
            <Mic size={44} />
          </button>

          {callBanner && (
            <div
              style={{
                maxWidth: "300px",
                background: "rgba(255, 255, 255, 0.12)",
                borderRadius: "12px",
                padding: "10px 14px",
                fontSize: "13px",
                lineHeight: 1.4,
              }}
            >
              {callBanner}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setBookMode((v) => !v)}
            style={{
              padding: "12px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.25)",
              background: bookMode ? "#2563eb" : "transparent",
              color: "#ffffff",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            {bookMode ? "Запись в книгу: ВКЛ" : "Запись в книгу"}
          </button>

          <button
            type="button"
            onClick={() => setVoiceCallOpen(false)}
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "50%",
              border: "none",
              background: "#ef4444",
              color: "#ffffff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <PhoneOff size={22} />
          </button>
        </div>
      </div>
    );
  }
 return (
    <div
      style={{
        height: "100dvh",
        background: "linear-gradient(180deg, #e8f4ff 0%, #f3efff 100%)",
        color: "#111827",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.35)",
            zIndex: 50,
            display: "flex",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "290px",
              maxWidth: "84vw",
              height: "100%",
              background: "#ffffff",
              padding: "20px 18px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "4px 0 24px rgba(15, 23, 42, 0.12)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "18px", overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <strong style={{ fontSize: "17px" }}>Меню</strong>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: "4px" }}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: "14px",
                  padding: "12px 14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {user?.name || user?.email || "Гость"}
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>Личный кабинет</div>
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    title="Выйти"
                    style={{
                      border: "none",
                      background: "#fee2e2",
                      color: "#b91c1c",
                      borderRadius: "10px",
                      padding: "8px",
                      cursor: "pointer",
                      display: "inline-flex",
                    }}
                  >
                    <LogOut size={16} />
                  </button>
                ) : (
                  <Link
                    to="/sign-in"
                    style={{ fontSize: "13px", fontWeight: 600, color: "#2563eb", textDecoration: "none" }}
                  >
                    Войти
                  </Link>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setBookOpen(true);
                }}
                style={{
                  width: "100%",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  borderRadius: "12px",
                  padding: "11px 14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <BookOpen size={17} color="#2563eb" /> Книга воспоминаний
                </span>
                <span style={{ fontSize: "12px", color: "#64748b" }}>{bookChapters.length}</span>
              </button>

              <div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#64748b", marginBottom: "8px" }}>
                  История бесед
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {chatHistory.length === 0 && (
                    <div style={{ fontSize: "13px", color: "#94a3b8", padding: "6px 2px" }}>
                      Пока нет других бесед
                    </div>
                  )}
                  {chatHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate(`/app/chats/${item.id}`);
                      }}
                      style={{
                        textAlign: "left",
                        border: "none",
                        background: item.id === chat.id ? "#eff6ff" : "transparent",
                        color: item.id === chat.id ? "#1d4ed8" : "#1e293b",
                        borderRadius: "10px",
                        padding: "9px 10px",
                        fontSize: "13.5px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                      }}
                    >
                      <MessageSquare size={15} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.title || "Новая беседа"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setAboutOpen(true);
              }}
              style={{
                border: "none",
                background: "#f1f5f9",
                color: "#334155",
                borderRadius: "12px",
                padding: "10px 14px",
                fontSize: "13.5px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              О сервисе / Что умеет помощник
            </button>
          </aside>
        </div>
      )}
      {bookOpen && (
        <div
          onClick={() => setBookOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            zIndex: 55,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              width: "100%",
              maxWidth: "560px",
              maxHeight: "82vh",
              display: "flex",
              flexDirection: "column",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(15, 23, 42, 0.18)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
              <strong style={{ fontSize: "18px", display: "flex", alignItems: "center", gap: "8px" }}>
                <BookOpen size={20} color="#2563eb" /> Книга воспоминаний
              </strong>
              <button
                type="button"
                onClick={() => setBookOpen(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "12px", paddingRight: "4px" }}>
              {bookChapters.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "14px", lineHeight: 1.5 }}>
                  Здесь будут собираться главы вашей книги. Нажмите «В книгу» под любым ответом помощника или скажите голосом: «Сохрани это в книгу».
                </p>
              ) : (
                bookChapters.map((chapter, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: "#f8fafc",
                      borderRadius: "12px",
                      padding: "12px 14px",
                      fontSize: "14.5px",
                      lineHeight: 1.55,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {chapter}
                  </div>
                ))
              )}
            </div>

            {bookChapters.length > 0 && (
              <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                <button
                  type="button"
                  onClick={downloadBookFile}
                  style={{
                    flex: 1,
                    border: "none",
                    background: "#1e293b",
                    color: "#ffffff",
                    borderRadius: "12px",
                    padding: "11px 16px",
                    fontSize: "14px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    cursor: "pointer",
                  }}
                >
                  <Download size={16} /> Скачать книгу (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => setBookChapters([])}
                  style={{
                    border: "1px solid #e2e8f0",
                    background: "#ffffff",
                    color: "#64748b",
                    borderRadius: "12px",
                    padding: "11px 14px",
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Очистить
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {aboutOpen && (
        <div
          onClick={() => setAboutOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            zIndex: 55,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              width: "100%",
              maxWidth: "460px",
              padding: "22px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <strong style={{ fontSize: "17px" }}>Что умеет помощник</strong>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", lineHeight: 1.55, color: "#475569" }}>
              Помощник бережно расспросит о важных событиях жизни, превратит ваши голосовые или текстовые рассказы в связные главы и соберёт их в единую семейную книгу воспоминаний.
            </p>
          </div>
        </div>
      )}

      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          backdropFilter: "blur(10px)",
          background:"rgba(232, 244, 255, 0.85)",
         flexShrink: 0,

        }}
      >
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Открыть меню"
          style={{
            width: "40px",
            height: "40px",
            borderRadius: "50%",
            border: "none",
            background: "rgba(255, 255, 255, 0.85)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(30, 58, 138, 0.06)",
          }}
        >
          <Menu size={20} color="#1e293b" />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontWeight: 600, fontSize: "15.5px", color: "#1e293b" }}>
            {chat.title && chat.title !== "New conversation" ? chat.title : "Книга Семьи"}

          </span>
          {bookMode && (
            <span
              style={{
                fontSize: "11px",
                fontWeight: 600,
                background: "#dbeafe",
                color: "#1d4ed8",
                padding: "3px 8px",
                borderRadius: "999px",
              }}
            >
              Запись в книгу
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          title="Новый чат"
          style={{
            width: "40px",
            height: "40px",
            borderRadius: "50%",
            border: "none",
            background: "rgba(255, 255, 255, 0.85)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(30, 58, 138, 0.06)",
          }}
        >
          <Plus size={20} color="#1e293b" />
        </button>
      </header>

      <main
        style={{ 
          flex: 1,
          overflowY: "auto",
          width: "100%",
          maxWidth: "740px",
          margin: "0 auto",
          padding: "12px 16px 24px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        {callBanner && (
          <div
            style={{
              background: "rgba(255, 255, 255, 0.85)",
              borderRadius: "14px",
              padding: "10px 14px",
              fontSize: "13px",
              color: "#475569",
              textAlign: "center",
            }}
          >
            {callBanner}
          </div>
        )}

        {error && (
          <div
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              borderRadius: "14px",
              padding: "12px 14px",
              fontSize: "13.5px",
            }}
          >
            {error.message}
          </div>
        )}

        {messages.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "32px 8px",
              gap: "16px",
            }}
          >
           <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                <style>{`
                  @keyframes chatBotLook {
                    0%, 40%, 100% { transform: translate(0, 0); }
                    45%, 65% { transform: translate(-3px, -1px); }
                    70%, 90% { transform: translate(3px, -1px); }
                  }
                  @keyframes chatBotBlink {
                    0%, 94%, 100% { transform: scaleY(1); }
                    97% { transform: scaleY(0.1); }
                  }
                `}</style>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  {[0, 1].map((eye) => (
                    <div
                      key={eye}
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "50%",
                        background: "#ffffff",
                        border: "3px solid #2563eb",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 4px 12px rgba(37, 99, 235, 0.16)",
                        animation: "chatBotBlink 4.5s infinite",
                      }}
                    >
                      <div
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "50%",
                          background: "#1d4ed8",
                          position: "relative",
                          animation: "chatBotLook 6s infinite ease-in-out",
                        }}
                      >
                        <div
                          style={{
                            width: "5px",
                            height: "5px",
                            borderRadius: "50%",
                            background: "#ffffff",
                            position: "absolute",
                            top: "2px",
                            left: "3px",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  style={{
                    width: "22px",
                    height: "10px",
                    borderBottom: "3px solid #2563eb",
                    borderRadius: "0 0 14px 14px",
                    marginTop: "-2px",
                  }}
                />
              </div>
            <div>
              <h1 style={{ fontSize: "21px", fontWeight: 700, margin: "0 0 6px" }}>
                О чём расскажете сегодня?
              </h1>
              <p style={{ margin: 0, fontSize: "14.5px", color: "#475569" }}>
                Напишите сообщение или нажмите «Голос», чтобы диктовать без рук
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%", maxWidth: "420px", marginTop: "8px" }}>
              {suggestions.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => void sendMessage({ role: "user", parts: [{ type: "text", text }] })}
                  style={{
                    border: "1px solid rgba(255, 255, 255, 0.9)",
                    background: "rgba(255, 255, 255, 0.72)",
                    borderRadius: "14px",
                    padding: "11px 14px",
                    fontSize: "14px",
                    color: "#1e293b",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => {
            const isUser = message.role === "user";
            const fullText = getMessageText(message);
            return (
              <div
                key={message.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: isUser ? "flex-end" : "flex-start",
                  gap: "6px",
                }}
              >
                {message.parts.map((part, index) => (
                  <MessagePart key={index} part={part} isUser={isUser} />
                ))}
                {!isUser && fullText && (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingLeft: "2px" }}>
                    <button
                      type="button"
                      onClick={() => void copyMessage(message)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#64748b",
                        fontSize: "12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                    >
                      {copiedMessageId === message.id ? <Check size={14} /> : <Copy size={14} />}
                      {copiedMessageId === message.id ? "Скопировано" : "Копировать"}
                    </button>

                    <button
                      type="button"
                      onClick={() => speakText(fullText, false)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#64748b",
                        fontSize: "12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                    >
                      <Volume2 size={14} /> Озвучить
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveToBookButton(message)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: savedMessageId === message.id ? "#16a34a" : "#2563eb",
                        fontSize: "12px",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                    >
                      <BookOpen size={14} />
                      {savedMessageId === message.id ? "В книге" : "В книгу"}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </main>

      <footer
        style={{
          position: "sticky",
          bottom: 0,
          padding: "10px 14px 16px",
          background: "linear-gradient(180deg, rgba(243,239,255,0) 0%, #f3efff 35%)",
        }}
      >
        <div style={{ maxWidth: "740px", margin: "0 auto", position: "relative" }}>
          {showPlusMenu && (
            <div
              style={{
                position: "absolute",
                bottom: "64px",
                left: "0",
                background: "#ffffff",
                borderRadius: "16px",
                padding: "8px",
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                minWidth: "210px",
                zIndex: 30,
              }}
            >
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <ImagePlus size={18} color="#2563eb" /> Загрузить фото / файл
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  setBookOpen(true);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <BookOpen size={18} color="#7c3aed" /> Открыть книгу ({bookChapters.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  setBookMode((prev) => !prev);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <Sparkles size={18} color={bookMode ? "#16a34a" : "#64748b"} />
                {bookMode ? "Выключить автозапись" : "Автозапись в книгу"}
              </button>
            </div>
          )}

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,.pdf,.txt,.doc,.docx"
            style={{ display: "none" }}
            onChange={(e) => void handlePhotoPick(e.target.files)}
          />

          {uploadedPhotoName && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "#ffffff",
                padding: "5px 10px",
                borderRadius: "999px",
                fontSize: "12px",
                marginBottom: "8px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
              }}
            >
              <span>{uploadedPhotoName}</span>
              <button
                type="button"
                onClick={() => {
                  setUploadedPhotoName("");
                  setSelectedAttachmentIds([]);
                }}
                style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => void submit(e)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "#ffffff",
              borderRadius: "28px",
              padding: "6px 8px",
              boxShadow: "0 6px 24px rgba(30, 58, 138, 0.08)",
            }}
          >
            <button
              type="button"
              onClick={() => setShowPlusMenu((prev) => !prev)}
              aria-label="Дополнительно"
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "50%",
                border: "none",
                background: "#f1f5f9",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Plus size={20} color="#1e293b" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Задайте вопрос или расскажите историю…"
              style={{
                flex: 1,
                border: "none",
                outline: "none",
                background: "transparent",
                fontSize: "15px",
                color: "#111827",
                minWidth: 0,
              }}
            />

            <button
              type="button"
              onClick={startListening}
              title="Голосовой ввод"
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "50%",
                border: "none",
                background: isListening ? "#fee2e2" : "transparent",
                color: isListening ? "#dc2626" : "#475569",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Mic size={20} />
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={stop}
                title="Остановить"
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  border: "none",
                  background: "#1e293b",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <CircleStop size={20} />
              </button>
            ) : input.trim() || selectedAttachmentIds.length > 0 ? (
              <button
                type="submit"
                title="Отправить"
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  border: "none",
                  background: "#2563eb",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <ArrowUp size={20} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setVoiceCallOpen(true)}
                title="Общаться голосом"
                style={{
                  height: "38px",
                  padding: "0 12px",
                  borderRadius: "999px",
                  border: "none",
                  background: "linear-gradient(135deg, #2563eb 0%, #6366f1 100%)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <AudioLines size={16} /> Голос
              </button>
            )}
          </form>
        </div>
      </footer>
    </div>
  );
}
