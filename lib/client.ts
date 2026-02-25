export interface StudentClientSession {
  sessionId: string;
  teamId: string;
  studentId: string;
  nickname: string;
  teamName: string;
  sessionTitle: string;
}

export interface TeacherClientSession {
  sessionId: string;
  teacherKey: string;
}

const STUDENT_SESSION_KEY = "bow_student_session_v1";
const TEACHER_SESSION_KEY = "bow_teacher_session_v1";

export function readStudentSession(): StudentClientSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STUDENT_SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as StudentClientSession;
  } catch {
    return null;
  }
}

export function writeStudentSession(session: StudentClientSession): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(session));
}

export function clearStudentSession(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STUDENT_SESSION_KEY);
}

export function readTeacherSession(): TeacherClientSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(TEACHER_SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as TeacherClientSession;
  } catch {
    return null;
  }
}

export function writeTeacherSession(session: TeacherClientSession): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify(session));
}

export function clearTeacherSession(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(TEACHER_SESSION_KEY);
}
