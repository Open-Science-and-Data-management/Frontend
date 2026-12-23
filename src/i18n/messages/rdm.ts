import type { Text } from "./text";

export const rdmMessages = {
  "rdm.label": {
    th: "การส่งแผนไป GakuNin RDM",
    en: "Sending the plan to GakuNin RDM",
  },
  "rdm.heading": { th: "GakuNin RDM", en: "GakuNin RDM" },
  "rdm.loading": {
    th: "กำลังตรวจสถานะ GakuNin RDM…",
    en: "Checking GakuNin RDM…",
  },
  "rdm.loadFailed": {
    th: "ตรวจสถานะ GakuNin RDM ไม่สำเร็จ",
    en: "Couldn't check GakuNin RDM",
  },
  "rdm.tryAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "rdm.notQueued": {
    th: "ยังไม่มีอะไรจะส่ง แผนจะถูกส่งไป GakuNin RDM เมื่อมีเวอร์ชันที่มีผล",
    en: "Nothing to send yet. The plan goes to GakuNin RDM once a version of it is in force.",
  },
  "rdm.queued": {
    th: "รอส่งเวอร์ชัน {number}",
    en: "Waiting to send version {number}",
  },
  "rdm.queuedPlan": { th: "รอส่งแผน", en: "Waiting to send the plan" },
  "rdm.sending": {
    th: "กำลังส่งเวอร์ชัน {number}",
    en: "Sending version {number}",
  },
  "rdm.sendingPlan": { th: "กำลังส่งแผน", en: "Sending the plan" },
  "rdm.retry": {
    th: "ลองแล้ว {attempts} จาก {max} ครั้ง จะลองใหม่ {when}",
    en: "Tried {attempts} of {max} times; trying again {when}",
  },
  "rdm.workerOff": {
    th: "ระบบส่งไป GakuNin RDM ปิดอยู่ แผนอยู่ในคิวและจะถูกส่งเมื่อเปิดระบบ",
    en: "Sending to GakuNin RDM is switched off. The plan is in the queue and will be sent once it's switched back on.",
  },
  "rdm.syncedNoDate": {
    th: "เวอร์ชัน {number} อยู่ใน GakuNin RDM แล้ว",
    en: "Version {number} is in GakuNin RDM",
  },
  "rdm.lastSent": {
    th: "DMP v{number} · ส่งล่าสุด {date}",
    en: "DMP v{number} · Last sent {date}",
  },
  "rdm.newerWaiting": {
    th: "เวอร์ชัน {number} ใหม่กว่า และรอส่งอยู่",
    en: "Version {number} is newer and waits to be sent.",
  },
  "rdm.open": { th: "เปิดใน GakuNin RDM", en: "Open in GakuNin RDM" },
  "rdm.failed": {
    th: "ส่งแผนไป GakuNin RDM ไม่สำเร็จ",
    en: "Couldn't send the plan to GakuNin RDM",
  },
  "rdm.lastError": { th: "ระบบแจ้งว่า:", en: "The server reported:" },
  "rdm.sendAgain": { th: "ส่งใหม่", en: "Send again" },
  "rdm.asking": { th: "กำลังขอส่งใหม่…", en: "Asking…" },
  "rdm.notAllowed": {
    th: "คุณไม่มีสิทธิ์ส่งแผนนี้ไป GakuNin RDM",
    en: "You can't send this plan to GakuNin RDM.",
  },
  "rdm.sendFailed": {
    th: "ขอส่งแผนใหม่ไม่สำเร็จ",
    en: "Couldn't ask for the plan to be sent again.",
  },
  "rdm.toast.sending": {
    th: "กำลังส่งแผนไป GakuNin RDM",
    en: "Sending to GakuNin RDM",
  },
  "rdm.toast.sendFailed": { th: "ส่งไม่สำเร็จ", en: "Couldn't send" },
  "rdm.toast.sent": {
    th: "ส่งแผนไป GakuNin RDM แล้ว",
    en: "Sent to GakuNin RDM",
  },
  "rdm.toast.failed": {
    th: "ส่งไม่สำเร็จ ดูรายละเอียดที่แผง GakuNin RDM",
    en: "Couldn't send, see details",
  },
} satisfies Record<string, Text>;
