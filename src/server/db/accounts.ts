export interface AccountSpec {
  nexusId: string;
  email: string;
  role: string;
}

// The nx- ids are fixed keys and don't follow the display names (nx-grace is Dilini Jayawardena).
export const ACCOUNTS: AccountSpec[] = [
  { nexusId: "nx-grace", email: "dilini.jayawardena@asterion.example", role: "Project Manager, Nuwarawewa compressor inspection programme" },
  { nexusId: "nx-hiro", email: "kasun.wickramasinghe@asterion.example", role: "Project Manager, Ceylon Ridge turbine survey" },
  { nexusId: "nx-nadia", email: "fathima.rizwan@nuwarawewa.example", role: "Client Representative, Nuwarawewa Energy" },
  { nexusId: "nx-owen", email: "ruwan.fernando@ceylonridge.example", role: "Client Representative, Ceylon Ridge Power" },
  { nexusId: "nx-jaya", email: "jaya.silva@asterion.example", role: "Specialist" },
  { nexusId: "nx-lena", email: "tharushi.gunasekara@haputale.example", role: "Partner engineer, Haputale Partners" },
  { nexusId: "nx-marco", email: "nuwan.bandara@asterion.example", role: "Specialist" },
  { nexusId: "nx-chen", email: "arjun.sivakumar@asterion.example", role: "Reviewer" },
  { nexusId: "nx-ben", email: "shehan.dissanayake@asterion.example", role: "Reviewer" },
  { nexusId: "nx-dina", email: "sanduni.herath@asterion.example", role: "Reviewer and Author" },
  { nexusId: "nx-elena", email: "nirmala.abeysekera@asterion.example", role: "Knowledge Steward" },
  { nexusId: "nx-isla", email: "ishara.weerasinghe@asterion.example", role: "Supervisor, Nuwarawewa compressor inspection programme" },
  { nexusId: "nx-amara", email: "amara.perera@asterion.example", role: "Author (operations without a screen in this release)" },
  { nexusId: "nx-farid", email: "imran.mohideen@asterion.example", role: "Regional Lead (operations without a screen in this release)" },
];

export function parseAccountPasswords(raw: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of (raw ?? "").split(",")) {
    const at = pair.indexOf(":");
    if (at > 0) out[pair.slice(0, at).trim()] = pair.slice(at + 1).trim();
  }
  return out;
}
