/** Small JSON preferences in localStorage (page filters, saved test patterns). Best effort only. */
export function loadPref<T>(key: string, sanitize: (raw: unknown) => T): T {
  try {
    const raw = localStorage.getItem(key);
    return sanitize(raw === null ? null : JSON.parse(raw));
  } catch {
    return sanitize(null);
  }
}

export function savePref(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode: the page still works, it just will not remember */
  }
}
