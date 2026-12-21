import { create } from "zustand";
import {
  currentSession,
  getSessionUserId,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";
import {
  messageText,
  translate,
  type Message,
  type MessageDescriptor,
} from "@/i18n";

export interface ToastAction {
  /**
   * The button's words. When the label was sent as a message, this is only a
   * compatibility snapshot of its words when sent: the toaster renders
   * `messages.actionLabel`, and new code should read that, not this.
   */
  label: string;
  onClick: () => void;
}

/**
 * The parts of a toast sent as messages ({ key, vars }) rather than strings.
 * These are what the toaster shows, put into words in the language chosen
 * while the toast is on screen.
 */
export interface ToastMessages {
  title?: MessageDescriptor;
  description?: MessageDescriptor;
  actionLabel?: MessageDescriptor;
}

export interface ToastItem {
  id: string;
  /**
   * The title's words. When the title was sent as a message, this is only a
   * compatibility snapshot of its words when sent (for existing code that
   * reads a toast as text): the toaster renders `messages.title`, and new
   * code should read that, not this.
   */
  title: string;
  /**
   * The description's words. When it was sent as a message, this is only a
   * compatibility snapshot of its words when sent: the toaster renders
   * `messages.description`, and new code should read that, not this.
   */
  description?: string;
  variant?: "default" | "destructive";
  action?: ToastAction;
  /**
   * Only on a toast with a part sent as a message: the source of truth for
   * those parts, put into words by the toaster in the language chosen now.
   */
  messages?: ToastMessages;
}

/** What `toast` takes: each text a string, or a message to put into words. */
export interface ToastInput {
  title: Message;
  description?: Message;
  variant?: ToastItem["variant"];
  action?: { label: Message; onClick: () => void };
}

interface ToastState {
  toasts: ToastItem[];
  toast: (toast: ToastInput) => string;
  dismiss: (id: string) => void;
}

const asMessage = (text: Message | undefined) =>
  typeof text === "object" ? text : undefined;

/** A toast as stored: strings as they came, messages kept beside their words. */
const stored = (toast: ToastInput, id: string): ToastItem => {
  const found: ToastMessages = {
    title: asMessage(toast.title),
    description: asMessage(toast.description),
    actionLabel: asMessage(toast.action?.label),
  };
  const messages = Object.fromEntries(
    Object.entries(found).filter(([, message]) => message),
  ) as ToastMessages;
  if (Object.keys(messages).length === 0)
    return { ...(toast as Omit<ToastItem, "id">), id };
  const words = (text: Message) => messageText(text, translate);
  const item: ToastItem = { id, title: words(toast.title), messages };
  if (toast.description !== undefined)
    item.description = words(toast.description);
  if (toast.variant !== undefined) item.variant = toast.variant;
  if (toast.action)
    item.action = { ...toast.action, label: words(toast.action.label) };
  return item;
};

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],

  toast: (toast) => {
    const id = Math.random().toString(36).substring(2, 9);
    set((state) => ({ toasts: [...state.toasts, stored(toast, id)] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 6000);
    return id;
  },

  dismiss: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

/**
 * `toast` for whoever is signed in now. Taken when something is started and
 * used when it ends: if someone else has signed in by then, the notice isn't
 * theirs, and is dropped.
 */
export const toastForSession = () => {
  const session = currentSession();
  return (toast: ToastInput) => {
    if (isCurrentSession(session)) useToastStore.getState().toast(toast);
  };
};

// Notices, and the buttons on them, belong to the person who was signed in:
// none is left when the next signs in. (Signed out, no page shows any.)
onSessionChange(() => {
  if (getSessionUserId() !== null) useToastStore.setState({ toasts: [] });
});
