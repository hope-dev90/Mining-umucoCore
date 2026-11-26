import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendMessage } from '../shared/services/geminiChat';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useAuth } from '../shared/contexts/AuthContext';
import UmucoLogo from '../shared/components/UmucoLogo';
import '../shared/components/ChatWidget.css';

// Adapted from UmucoCore.rw's ChatWidget: same look and backend, mining domain.
const ERRORS = {
  en: { limit: "You've reached today's question limit. Please come back tomorrow.", disabled: 'The AI assistant has been paused by the administrators.', not_configured: "The AI assistant isn't set up yet. Please try again later.", rate_limited: 'Too many questions at once. Please wait a moment.', auth: 'Please log in to use the AI assistant.', network: 'No connection. Check your network and try again.', default: "Sorry, we couldn't get a response right now. Please try again." },
  rw: { limit: "Wageze ku mubare w'ibibazo wemerewe uyu munsi. Ongera ugerageze ejo.", disabled: "Umufasha wa AI wahagaritswe by'agateganyo n'abayobozi.", not_configured: 'Umufasha wa AI ntarategurwa neza. Ongera ugerageze nyuma.', rate_limited: 'Ibibazo byinshi icyarimwe. Tegereza gato.', auth: 'Injira kugira ngo ukoreshe umufasha wa AI.', network: 'Nta interineti. Reba aho uhuza ugerageze nanone.', default: 'Ihangane, ntibishoboka kubona igisubizo ubu. Ongera ugerageze.' },
  fr: { limit: 'Vous avez atteint la limite de questions pour aujourd’hui. Réessayez demain.', disabled: 'L’assistant IA est temporairement désactivé par les administrateurs.', not_configured: 'L’assistant IA n’est pas encore configuré. Réessayez plus tard.', rate_limited: 'Trop de questions d’un coup. Patientez un instant.', auth: 'Connectez-vous pour utiliser l’assistant IA.', network: 'Pas de connexion. Vérifiez votre réseau et réessayez.', default: 'Désolé, nous n’avons pas pu obtenir de réponse. Réessayez.' },
};

// Other components can open the widget (optionally with a question) via this event.
export const openMiningChat = (question) => window.dispatchEvent(new CustomEvent('mining-chat:open', { detail: { question } }));

export default function ChatWidget() {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const errors = ERRORS[language] || ERRORS.en;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([{ role: 'model', parts: t('chat.greeting') }]);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { setMessages([{ role: 'model', parts: t('chat.greeting') }]); }, [language]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, open]);
  useEffect(() => {
    const onOpen = (e) => { setOpen(true); if (e.detail?.question) setInput(e.detail.question); };
    window.addEventListener('mining-chat:open', onOpen);
    return () => window.removeEventListener('mining-chat:open', onOpen);
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setMessages((prev) => [...prev, { role: 'user', parts: text }]);
    setInput('');
    setLoading(true);
    try {
      const history = messages.slice(1).filter((m, i, list) => !m.isError && !(m.role === 'user' && list[i + 1]?.isError));
      const reply = await sendMessage(history, text, language);
      setMessages((prev) => [...prev, { role: 'model', parts: reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'model', parts: errors[err.code] || errors.default, isError: true }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-widget" role="complementary" aria-label={t('chat.title')}>
      {open && (
        <div className="chat-window" role="dialog" aria-label={t('chat.title')}>
          <div className="chat-header">
            <div className="chat-header-info">
              <UmucoLogo style={{ width: 24, height: 24 }} />
              <span className="chat-title">{t('chat.title')}</span>
            </div>
            <button className="chat-close-btn" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </div>

          <div className="chat-messages" role="log" aria-live="polite">
            {messages.map((msg, i) => (
              <div key={i} className={`chat-bubble ${msg.role === 'user' ? 'chat-bubble--user' : 'chat-bubble--bot'}${msg.isError ? ' chat-bubble--error' : ''}`} style={{ whiteSpace: 'pre-wrap' }}>
                {msg.parts}
              </div>
            ))}
            {loading && <div className="chat-bubble chat-bubble--bot chat-bubble--typing"><span /><span /><span /></div>}
            <div ref={bottomRef} />
          </div>

          {user ? (
            <>
              <div className="chat-input-row">
                <textarea
                  className="chat-input"
                  rows={1}
                  placeholder={t('chat.placeholder')}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  aria-label={t('chat.placeholder')}
                />
                <button className="chat-send-btn" onClick={handleSend} disabled={loading || !input.trim()} aria-label="Send">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              </div>
              <p style={{ fontSize: 10, color: '#8C847E', padding: '0 14px 10px', textAlign: 'center' }}>{t('chat.disclaimer')}</p>
            </>
          ) : (
            <div style={{ padding: 14 }}>
              <Link to="/login" onClick={() => setOpen(false)} className="block text-center bg-[#8D493A] hover:bg-[#3E2723] text-[#FDFBF7] text-sm font-medium py-2.5 rounded-[25px]">
                {t('chat.signIn')}
              </Link>
            </div>
          )}
        </div>
      )}

      <button className="chat-launcher" onClick={() => setOpen((o) => !o)} aria-label={t('chat.title')} aria-expanded={open}>
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        )}
      </button>
    </div>
  );
}
