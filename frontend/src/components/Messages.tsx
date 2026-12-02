'use client';

import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Alert, type Tone } from '@/components/ui/Feedback';

interface Message {
  id: number;
  tone: Tone;
  text: string;
}

interface MessagesValue {
  notify(tone: Tone, text: string): void;
  success(text: string): void;
  error(text: string): void;
}

const MessagesContext = createContext<MessagesValue | null>(null);

/** The messages area at the top of the page: every action gets a visible confirmation or error. */
export function MessagesProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setMessages((current) => current.filter((m) => m.id !== id)), []);

  const notify = useCallback(
    (tone: Tone, text: string) => {
      const id = nextId.current++;
      setMessages((current) => [...current.slice(-2), { id, tone, text }]);
      if (tone !== 'error') setTimeout(() => dismiss(id), 6000);
    },
    [dismiss],
  );

  const value = useMemo<MessagesValue>(
    () => ({ notify, success: (text) => notify('success', text), error: (text) => notify('error', text) }),
    [notify],
  );

  return (
    <MessagesContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-0 top-16 z-50 flex w-full max-w-sm flex-col gap-2 px-4" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className="slide-in-right pointer-events-auto relative rounded-lg shadow-lift">
            <Alert tone={message.tone}>{message.text}</Alert>
            <button
              type="button"
              onClick={() => dismiss(message.id)}
              className="absolute right-2 top-2 rounded p-1 text-slate-500 hover:bg-black/5"
              aria-label="Dismiss message"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </MessagesContext.Provider>
  );
}

export function useMessages(): MessagesValue {
  const value = useContext(MessagesContext);
  if (!value) throw new Error('useMessages must be used inside MessagesProvider');
  return value;
}
