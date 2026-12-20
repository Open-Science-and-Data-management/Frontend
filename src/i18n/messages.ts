/**
 * Interface text in both languages, one file per part of the app under
 * ./messages. Every key carries Thai and English, and `{name}` placeholders
 * must match across the two (both are tested). Keys are unique across files
 * (also tested).
 *
 * Thai drafts await review by a native speaker before release.
 */
import { dccMessages } from "./messages/dcc";
import { editorMessages } from "./messages/editor";
import { errorMessages } from "./messages/errors";
import { shellMessages } from "./messages/shell";

export const messageGroups = {
  shell: shellMessages,
  dcc: dccMessages,
  editor: editorMessages,
  errors: errorMessages,
} as const;

export const messages = {
  ...shellMessages,
  ...dccMessages,
  ...editorMessages,
  ...errorMessages,
};

export type MessageKey = keyof typeof messages;
