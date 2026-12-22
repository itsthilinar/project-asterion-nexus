const KEY = "nexus.records";

export function rememberedRecords(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function forgetRecords() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export function rememberRecord(recordId: string) {
  try {
    const list = [recordId, ...rememberedRecords().filter((r) => r !== recordId)].slice(0, 6);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}
