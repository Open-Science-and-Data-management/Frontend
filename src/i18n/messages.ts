/**
 * Interface text in both languages, one file per part of the app under
 * ./messages. Every key carries Thai and English, and `{name}` placeholders
 * must match across the two (both are tested). Keys are unique across files
 * (also tested).
 *
 * Thai drafts await review by a native speaker before release.
 */
import { authMessages } from "./messages/auth";
import { chatMessages } from "./messages/chat";
import { dccMessages } from "./messages/dcc";
import { dmpMessages } from "./messages/dmp";
import { editorMessages } from "./messages/editor";
import { errorMessages } from "./messages/errors";
import { dashboardMessages } from "./messages/dashboard";
import { helpMessages } from "./messages/help";
import { changeMessages } from "./messages/changes";
import { reviewPageMessages } from "./messages/reviewPages";
import { settingsMessages } from "./messages/settings";
import { shellMessages } from "./messages/shell";
import { taskMessages } from "./messages/task";
import { notificationMessages } from "./messages/notifications";
import { projectMessages } from "./messages/project";
import { quotaMessages } from "./messages/quota";
import { rdmMessages } from "./messages/rdm";

export const messageGroups = {
  shell: shellMessages,
  dcc: dccMessages,
  editor: editorMessages,
  errors: errorMessages,
  auth: authMessages,
  settings: settingsMessages,
  task: taskMessages,
  dmp: dmpMessages,
  reviewPages: reviewPageMessages,
  dashboard: dashboardMessages,
  help: helpMessages,
  changes: changeMessages,
  quota: quotaMessages,
  project: projectMessages,
  chat: chatMessages,
  notifications: notificationMessages,
  rdm: rdmMessages,
} as const;

export const messages = {
  ...shellMessages,
  ...dccMessages,
  ...editorMessages,
  ...errorMessages,
  ...authMessages,
  ...settingsMessages,
  ...taskMessages,
  ...dmpMessages,
  ...reviewPageMessages,
  ...dashboardMessages,
  ...helpMessages,
  ...changeMessages,
  ...quotaMessages,
  ...projectMessages,
  ...chatMessages,
  ...notificationMessages,
  ...rdmMessages,
};

export type MessageKey = keyof typeof messages;
