import { useRef, useEffect } from 'react';
import { Message } from '../types';

export const useChatPanel = (messages: Message[]) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return {
    messagesEndRef,
  };
};
