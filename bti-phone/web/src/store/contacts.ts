import { writable } from 'svelte/store';

export interface Contact {
  id?: number;
  name: string;
  number: string;
  avatar?: string;
  isMyCard?: boolean;
  isSelf?: boolean;
}

export const contactsState = writable<Contact[]>([]);
