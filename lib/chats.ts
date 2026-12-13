import { find, findOne, insert, now, newId } from './store';
import type { Chat, ChatMessage } from './types';

const CHATS = 'chats';
const MESSAGES = 'messages';

export function listChats(userId: string, projectId?: string): Chat[] {
  return find<Chat>(CHATS, (chat) => chat.userId === userId && (!projectId || chat.projectId === projectId)).sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function getChat(userId: string, chatId: string): Chat {
  const chat = findOne<Chat>(CHATS, (row) => row.id === chatId && row.userId === userId);
  if (!chat) throw new Error('Chat not found');
  return chat;
}

export function createChat(userId: string, projectId: string, title: string, mode: Chat['mode']): Chat {
  const chat: Chat = {
    id: newId('cht'),
    userId,
    projectId,
    title: title.slice(0, 120) || 'New conversation',
    mode,
    createdAt: now(),
    updatedAt: now(),
  };
  insert(CHATS, chat);
  return chat;
}

export function touchChat(chatId: string): void {
  const chat = findOne<Chat>(CHATS, (row) => row.id === chatId);
  if (chat) insertOrUpdate(chatId);
}

function insertOrUpdate(chatId: string): void {
  const chat = findOne<Chat>(CHATS, (row) => row.id === chatId);
  if (!chat) return;
  const { update } = require('./store') as typeof import('./store');
  update<Chat>(CHATS, chatId, { updatedAt: now() });
}

export function deleteChat(userId: string, chatId: string): void {
  const chat = findOne<Chat>(CHATS, (row) => row.id === chatId && row.userId === userId);
  if (!chat) return;
  const { remove } = require('./store') as typeof import('./store');
  remove(CHATS, (row) => row.id === chatId);
  remove<ChatMessage>(MESSAGES, (row) => row.chatId === chatId);
}

export function listMessages(chatId: string): ChatMessage[] {
  return find<ChatMessage>(MESSAGES, (message) => message.chatId === chatId).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}

export function addMessage(input: Omit<ChatMessage, 'id' | 'createdAt'>): ChatMessage {
  const message: ChatMessage = { ...input, id: newId('msg'), createdAt: now() };
  insert(MESSAGES, message);
  touchChat(input.chatId);
  return message;
}

export function recentTranscript(chatId: string, limit = 12): ChatMessage[] {
  return listMessages(chatId).slice(-limit);
}
