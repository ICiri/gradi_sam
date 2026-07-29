// CONTRACT: the auth workstream owns and implements this module.
// Other workstreams only import { getCurrentUser, SessionUser } from here.
// Until the auth feature lands this stub always returns null (= logged out).

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "provider" | "admin";
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  return null;
}
