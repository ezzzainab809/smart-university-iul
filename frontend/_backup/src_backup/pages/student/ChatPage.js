import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FiSend, FiPlus, FiTrash2, FiClock } from 'react-icons/fi';
import { sendMessage, getSessions, getSession, deleteSession } from '../../api/chat';

// ── Mock chat reply for demo (remove when backend ready) ─────────────────────
const MOCK_REPLIES = [
  "Based on your academic record, your current GPA is **3.45** with 78 credits earned.",
  "Your next exam is **Digital Signal Processing** on March 15th, 2026 at 9:00 AM in Hall A.",
  "You have completed **48.75%** of your degree requirements. You need 82 more credits to graduate.",
  "The CCE department head is **Dr. Rabih Wazneh**. Office hours are Sunday and Tuesday 10 AM – 12 PM.",
  "The library is open Monday to Friday **8:00 AM – 8:00 PM** and Saturday **9:00 AM – 4:00 PM**.",
  "To request a transcript, visit the registrar's office with your student ID. Processing takes 3–5 business days.",
  "Registration for **Spring 2026** is currently open. The add/drop period ends February 5th, 2026.",
  "Your Spring 2026 courses are: CCE301 (Digital Signal Processing), CCE302 (Computer Networks), and CCE303 (Embedded Systems).",
];

let mockReplyIndex = 0;
const getMockReply = () => {
  const reply = MOCK_REPLIES[mockReplyIndex % MOCK_REPLIES.length];
  mockReplyIndex++;
  return reply;
};

const USE_MOCK_CHAT = true;

// ── Markdown-lite renderer (bold + newlines) ──────────────────────────────────
const renderContent = (text) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
};

// ── Single message bubble ─────────────────────────────────────────────────────
const MessageBubble = ({ message }) => {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-white text-xs font-bold mr-2 flex-shrink-0 mt-0.5">
          AI
        </div>
      )}
      <div
        className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
          isUser
            ? 'bg-primary-600 text-white rounded-br-md'
            : 'bg-white text-gray-800 border border-gray-100 shadow-sm rounded-bl-md'
        }`}
      >
        {renderContent(message.content)}
        <p className={`text-xs mt-1 ${isUser ? 'text-primary-200' : 'text-gray-400'}`}>
          {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
      {isUser && (
        <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 text-xs font-bold ml-2 flex-shrink-0 mt-0.5">
          Me
        </div>
      )}
    </div>
  );
};

// ── Typing indicator ──────────────────────────────────────────────────────────
const TypingIndicator = () => (
  <div className="flex justify-start mb-4">
    <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-white text-xs font-bold mr-2 flex-shrink-0">
      AI
    </div>
    <div className="bg-white border border-gray-100 shadow-sm px-4 py-3 rounded-2xl rounded-bl-md">
      <div className="flex gap-1 items-center h-4">
        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  </div>
);

// ── Suggested prompts ─────────────────────────────────────────────────────────
const SUGGESTIONS = [
  "What is my current GPA?",
  "When is my next exam?",
  "What courses am I enrolled in?",
  "How many credits do I need to graduate?",
  "What are the library hours?",
  "How do I request a transcript?",
];

// ── Main ChatPage component ───────────────────────────────────────────────────
const ChatPage = () => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'assistant',
      content: "Hello! I'm your IUL Smart Assistant 👋 I can help you with your courses, schedule, grades, degree progress, and general university information. What would you like to know?",
      created_at: new Date().toISOString(),
    },
  ]);
  const [input, setInput]           = useState('');
  const [isTyping, setIsTyping]     = useState(false);
  const [sessionId, setSessionId]   = useState(null);
  const [sessions, setSessions]     = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(scrollToBottom, [messages, isTyping]);

  // Load session list
  const loadSessions = useCallback(async () => {
    if (USE_MOCK_CHAT) {
      setSessions([
        { session_id: 'mock-1', message_count: 5, last_message_at: new Date(Date.now() - 3600000).toISOString() },
        { session_id: 'mock-2', message_count: 12, last_message_at: new Date(Date.now() - 86400000).toISOString() },
      ]);
      return;
    }
    try {
      const data = await getSessions();
      setSessions(data);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  const startNewChat = () => {
    setMessages([{
      id: Date.now(),
      role: 'assistant',
      content: "New conversation started! How can I help you?",
      created_at: new Date().toISOString(),
    }]);
    setSessionId(null);
    inputRef.current?.focus();
  };

  const loadHistorySession = async (sid) => {
    if (USE_MOCK_CHAT) {
      setMessages([
        { id: 1, role: 'user',      content: 'What is my GPA?', created_at: new Date(Date.now() - 3600000).toISOString() },
        { id: 2, role: 'assistant', content: 'Your current GPA is **3.45** based on 78 credits earned.', created_at: new Date(Date.now() - 3595000).toISOString() },
      ]);
      setSessionId(sid);
      return;
    }
    setLoadingHistory(true);
    try {
      const msgs = await getSession(sid);
      setMessages(msgs);
      setSessionId(sid);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteSession = async (e, sid) => {
    e.stopPropagation();
    if (USE_MOCK_CHAT) {
      setSessions((prev) => prev.filter((s) => s.session_id !== sid));
      if (sessionId === sid) startNewChat();
      return;
    }
    await deleteSession(sid);
    setSessions((prev) => prev.filter((s) => s.session_id !== sid));
    if (sessionId === sid) startNewChat();
  };

  const sendMsg = async (text) => {
    if (!text.trim() || isTyping) return;

    const userMsg = { id: Date.now(), role: 'user', content: text.trim(), created_at: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      let responseText, newSessionId;

      if (USE_MOCK_CHAT) {
        await new Promise((r) => setTimeout(r, 1200 + Math.random() * 800));
        responseText = getMockReply();
        newSessionId = sessionId || 'mock-session-' + Date.now();
      } else {
        const data = await sendMessage(text.trim(), sessionId);
        responseText = data.response;
        newSessionId = data.session_id;
      }

      if (!sessionId) {
        setSessionId(newSessionId);
        loadSessions();
      }

      setMessages((prev) => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: responseText,
        created_at: new Date().toISOString(),
      }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: "Sorry, I couldn't process your request. Please try again.",
        created_at: new Date().toISOString(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(input); }
  };

  const formatSessionTime = (dt) => {
    const d = new Date(dt);
    const now = new Date();
    const diffH = (now - d) / 3600000;
    if (diffH < 1)  return 'Just now';
    if (diffH < 24) return `${Math.floor(diffH)}h ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="flex h-full bg-gray-50">
      {/* History Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} flex-shrink-0 transition-all duration-300 overflow-hidden bg-white border-r border-gray-200 flex flex-col`}>
        <div className="p-3 border-b border-gray-100">
          <button
            onClick={startNewChat}
            className="flex items-center gap-2 w-full px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition"
          >
            <FiPlus className="w-4 h-4" /> New Chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-6">No previous conversations</p>
          )}
          {sessions.map((s) => (
            <button
              key={s.session_id}
              onClick={() => loadHistorySession(s.session_id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm group hover:bg-gray-50 transition flex items-start justify-between gap-2 ${
                sessionId === s.session_id ? 'bg-primary-50 border border-primary-100' : ''
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 text-gray-500 text-xs mb-0.5">
                  <FiClock className="w-3 h-3" />
                  <span>{formatSessionTime(s.last_message_at)}</span>
                </div>
                <p className="text-gray-700 truncate">{s.message_count} messages</p>
              </div>
              <button
                onClick={(e) => handleDeleteSession(e, s.session_id)}
                className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition flex-shrink-0 mt-0.5"
              >
                <FiTrash2 className="w-3.5 h-3.5" />
              </button>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="text-gray-500 hover:text-gray-700 transition"
            title="Toggle history"
          >
            <FiClock className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-semibold text-gray-800">AI Campus Assistant</h2>
            <p className="text-xs text-gray-400">Powered by IUL Smart Assistant</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="w-2 h-2 bg-green-400 rounded-full" />
            <span className="text-xs text-gray-500">Online</span>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {loadingHistory ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full" />
            </div>
          ) : (
            <>
              {messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)}
              {isTyping && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Suggestions (show when only welcome message) */}
        {messages.length === 1 && !isTyping && (
          <div className="px-4 pb-2">
            <p className="text-xs text-gray-400 mb-2">Suggested questions:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMsg(s)}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-full text-gray-600 hover:bg-primary-50 hover:border-primary-300 hover:text-primary-700 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="px-4 py-3 bg-white border-t border-gray-200">
          <div className="flex items-end gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 focus-within:border-primary-400 focus-within:ring-1 focus-within:ring-primary-300 transition">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about your courses, schedule, or university…"
              rows={1}
              className="flex-1 bg-transparent text-sm text-gray-800 placeholder-gray-400 resize-none focus:outline-none max-h-32"
              style={{ minHeight: '24px' }}
            />
            <button
              onClick={() => sendMsg(input)}
              disabled={!input.trim() || isTyping}
              className="flex-shrink-0 w-8 h-8 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 text-white rounded-lg flex items-center justify-center transition"
            >
              <FiSend className="w-4 h-4" />
            </button>
          </div>
          <p className="text-center text-xs text-gray-400 mt-1.5">Press Enter to send · Shift+Enter for new line</p>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
