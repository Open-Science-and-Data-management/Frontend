import type { Text } from "./text";

/**
 * Sign in and sign up: the pages, their fields, and the sign-up checks
 * (the schema names these by key). English is word for word what the pages
 * said before. The reasons a sign-in or sign-up was refused are in errors.
 */
export const authMessages = {
  // Around both forms
  "auth.optional": { th: "(ไม่บังคับ)", en: "(optional)" },
  "auth.showPassword": { th: "แสดงรหัสผ่าน", en: "Show password" },
  "auth.hidePassword": { th: "ซ่อนรหัสผ่าน", en: "Hide password" },
  "auth.username": { th: "ชื่อผู้ใช้", en: "Username" },
  "auth.password": { th: "รหัสผ่าน", en: "Password" },

  // Sign in
  "auth.login.pageTitle": {
    th: "เข้าสู่ระบบ | DMP-Researcher",
    en: "Sign in | DMP-Researcher",
  },
  "auth.checkingSession": {
    th: "กำลังตรวจสอบการเข้าสู่ระบบ…",
    en: "Checking your sign-in…",
  },
  "auth.checkFailed": {
    th: "ตรวจสอบการเข้าสู่ระบบไม่สำเร็จ เซิร์ฟเวอร์ไม่ตอบกลับ",
    en: "Couldn't check your sign-in: the server didn't answer.",
  },
  "auth.checkAgain": { th: "ลองอีกครั้ง", en: "Try again" },
  "auth.checkSignIn": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "auth.login.heading": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "auth.login.welcome": {
    th: "ยินดีต้อนรับกลับสู่ DMP-Researcher",
    en: "Welcome back to DMP-Researcher.",
  },
  "auth.login.missing": {
    th: "กรอกชื่อผู้ใช้และรหัสผ่าน",
    en: "Enter your username and password.",
  },
  "auth.login.submit": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "auth.login.noAccount": {
    th: "ยังไม่มีบัญชี?",
    en: "Don't have an account?",
  },
  "auth.login.signUp": { th: "สมัครสมาชิก", en: "Sign up" },
  "auth.login.howItWorks": {
    th: "เพิ่งเคยใช้? ดูว่า DMP-Researcher ทำงานอย่างไร",
    en: "New here? See how DMP-Researcher works",
  },

  // Sign up
  "auth.register.pageTitle": {
    th: "สมัครสมาชิก | DMP-Researcher",
    en: "Sign up | DMP-Researcher",
  },
  "auth.register.heading": {
    th: "สร้างบัญชีของคุณ",
    en: "Create your account",
  },
  "auth.register.intro": {
    th: "สมัครเป็นนักวิจัยเพื่อร่างและจัดการแผนจัดการข้อมูลของคุณ",
    en: "Sign up as a researcher to draft and manage your Data Management Plans.",
  },
  "auth.register.accountType": { th: "ประเภทบัญชี", en: "Account type" },
  "auth.register.accountTypeNote": {
    th: "ประเภทบัญชีกำหนดว่าใครอนุมัติแผนของคุณ และเปลี่ยนภายหลังไม่ได้",
    en: "This decides who approves your plans. You can't change it later.",
  },
  "auth.register.institutional": {
    th: "นักวิจัยในสังกัดหน่วยงาน",
    en: "Institutional researcher",
  },
  "auth.register.institutionalNote": {
    th: "คุณสังกัดมหาวิทยาลัย สถาบัน หรือหน่วยงาน แผนของคุณจะส่งให้คณะกรรมการของหน่วยงานนั้นอนุมัติ",
    en: "You belong to a university, institute or agency. Your plans go to its committee for approval.",
  },
  "auth.register.citizen": { th: "นักวิจัยอิสระ", en: "Citizen researcher" },
  "auth.register.citizenNote": {
    th: "คุณทำวิจัยอย่างอิสระ คุณยืนยันแผนของคุณเอง และหลักฐานของคุณเป็นสิ่งรับรองแผน",
    en: "You research independently. You finalize your own plans, and your evidence stands behind them.",
  },
  "auth.register.personal": { th: "ข้อมูลส่วนตัว", en: "Personal information" },
  "auth.register.title": { th: "คำนำหน้า", en: "Title" },
  "auth.register.noTitle": { th: "ไม่ระบุ", en: "None" },
  "auth.register.title.mr": { th: "นาย", en: "Mr." },
  "auth.register.title.ms": { th: "นางสาว", en: "Ms." },
  "auth.register.title.mrs": { th: "นาง", en: "Mrs." },
  "auth.register.title.dr": { th: "ดร.", en: "Dr." },
  "auth.register.title.asstProf": { th: "ผศ.", en: "Asst. Prof." },
  "auth.register.title.assocProf": { th: "รศ.", en: "Assoc. Prof." },
  "auth.register.title.prof": { th: "ศ.", en: "Prof." },
  "auth.register.firstName": { th: "ชื่อ", en: "First name" },
  "auth.register.lastName": { th: "นามสกุล", en: "Last name" },
  "auth.register.email": { th: "อีเมล", en: "Email" },
  "auth.register.phone": { th: "โทรศัพท์", en: "Phone" },
  "auth.register.phoneExample": {
    th: "เช่น 081 234 5678",
    en: "e.g. 081 234 5678",
  },
  "auth.register.orcid": { th: "ORCID iD ของคุณ", en: "ORCID iD" },
  "auth.register.orcidHint": {
    th: "ใช้ระบุตัวคุณในฐานะผู้มีส่วนร่วมในแผนของคุณ",
    en: "Used to identify you as a contributor on your plans.",
  },
  "auth.register.affiliation": { th: "สังกัด", en: "Affiliation (สังกัด)" },
  "auth.register.affiliationNote": {
    th: "หน่วยงานที่คณะกรรมการจะเป็นผู้อนุมัติแผนของคุณ",
    en: "The organisation whose committee will approve your plans.",
  },
  "auth.register.organisation": { th: "หน่วยงาน", en: "Organisation" },
  "auth.register.organisationExample": {
    th: "เช่น สถาบันเทคโนโลยีพระจอมเกล้าเจ้าคุณทหารลาดกระบัง",
    en: "e.g. King Mongkut's Institute of Technology Ladkrabang",
  },
  "auth.register.department": {
    th: "คณะ / ภาควิชา",
    en: "Faculty / department",
  },
  "auth.register.departmentExample": {
    th: "เช่น คณะวิทยาศาสตร์",
    en: "e.g. Faculty of Science",
  },
  "auth.register.position": { th: "ตำแหน่ง", en: "Position" },
  "auth.register.positionExample": {
    th: "เช่น อาจารย์ นักศึกษาปริญญาเอก",
    en: "e.g. Lecturer, PhD student",
  },
  "auth.register.address": { th: "ที่อยู่", en: "Address (ที่อยู่)" },
  "auth.register.addressNote": {
    th: "คุณไม่ได้สังกัดหน่วยงาน จึงไม่มีผู้อื่นอนุมัติแผนของคุณ",
    en: "You aren't affiliated with an organisation, so nobody else signs your plans off.",
  },
  "auth.register.addressField": { th: "ที่อยู่", en: "Address" },
  "auth.register.addressHint": {
    th: "พื้นที่ที่คุณอยู่ เช่น อำเภอและจังหวัด",
    en: "Where you're based, e.g. district and province.",
  },
  "auth.register.signIn": { th: "ข้อมูลเข้าสู่ระบบ", en: "Sign-in details" },
  "auth.register.usernameHint": {
    th: "ใช้ตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข จุด ขีด หรือขีดล่าง",
    en: "Lowercase letters, numbers, dots, dashes or underscores.",
  },
  "auth.register.passwordHint": {
    th: "อย่างน้อย 8 ตัวอักษร มีทั้งตัวอักษรและตัวเลข",
    en: "At least 8 characters, with a letter and a number.",
  },
  "auth.register.confirmPassword": {
    th: "ยืนยันรหัสผ่าน",
    en: "Re-enter password",
  },
  "auth.register.submit": { th: "สร้างบัญชี", en: "Create account" },
  "auth.register.haveAccount": {
    th: "มีบัญชีอยู่แล้ว?",
    en: "Already have an account?",
  },
  "auth.register.signInLink": { th: "เข้าสู่ระบบ", en: "Sign in" },
  "auth.register.welcomeTitle": {
    th: "ยินดีต้อนรับ {name}",
    en: "Welcome, {name}",
  },
  "auth.register.welcomeBody": {
    th: "บัญชีของคุณพร้อมแล้ว เริ่มจากการสร้างโครงการ",
    en: "Your account is ready. Start by creating a project.",
  },

  // Sign-up checks, named by key in the registration schema
  "auth.check.nameRequired": {
    th: "กรุณากรอกชื่อ",
    en: "First name is required",
  },
  "auth.check.surnameRequired": {
    th: "กรุณากรอกนามสกุล",
    en: "Last name is required",
  },
  "auth.check.email": {
    th: "กรอกอีเมลให้ถูกต้อง",
    en: "Enter a valid email address",
  },
  "auth.check.phone": {
    th: "กรอกหมายเลขโทรศัพท์ให้ถูกต้อง",
    en: "Enter a valid phone number",
  },
  "auth.check.orcid": {
    th: "ORCID มีรูปแบบเช่น 0000-0002-1825-0097",
    en: "ORCID looks like 0000-0002-1825-0097",
  },
  "auth.check.usernameMin": {
    th: "อย่างน้อย 3 ตัวอักษร",
    en: "At least 3 characters",
  },
  "auth.check.usernameMax": {
    th: "ไม่เกิน 30 ตัวอักษร",
    en: "At most 30 characters",
  },
  "auth.check.usernameChars": {
    th: "ใช้ตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข จุด ขีด หรือขีดล่าง",
    en: "Use lowercase letters, numbers, dots, dashes or underscores",
  },
  "auth.check.passwordMin": {
    th: "อย่างน้อย 8 ตัวอักษร",
    en: "At least 8 characters",
  },
  "auth.check.passwordLetter": {
    th: "ต้องมีตัวอักษรอย่างน้อยหนึ่งตัว",
    en: "Include at least one letter",
  },
  "auth.check.passwordNumber": {
    th: "ต้องมีตัวเลขอย่างน้อยหนึ่งตัว",
    en: "Include at least one number",
  },
  "auth.check.passwordsDiffer": {
    th: "รหัสผ่านไม่ตรงกัน",
    en: "Passwords don't match",
  },
  "auth.check.organisationRequired": {
    th: "กรุณาระบุหน่วยงานของคุณ",
    en: "Your organisation is required",
  },
} satisfies Record<string, Text>;
