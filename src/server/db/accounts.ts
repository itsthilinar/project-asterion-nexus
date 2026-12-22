export interface AccountSpec {
  nexusId: string;
  email: string;
  role: string;
}

export const ACCOUNTS: AccountSpec[] = [
  { nexusId: "nx-dilini", email: "dilini.jayawardena@asterion.example", role: "Project Manager, Nuwarawewa compressor inspection programme" },
  { nexusId: "nx-kasun", email: "kasun.wickramasinghe@asterion.example", role: "Project Manager, Ceylon Ridge turbine survey" },
  { nexusId: "nx-fathima", email: "fathima.rizwan@nuwarawewa.example", role: "Client Representative, Nuwarawewa Energy" },
  { nexusId: "nx-ruwan", email: "ruwan.fernando@ceylonridge.example", role: "Client Representative, Ceylon Ridge Power" },
  { nexusId: "nx-jaya", email: "jaya.silva@asterion.example", role: "Specialist" },
  { nexusId: "nx-tharushi", email: "tharushi.gunasekara@haputale.example", role: "Partner engineer, Haputale Partners" },
  { nexusId: "nx-nuwan", email: "nuwan.bandara@asterion.example", role: "Specialist" },
  { nexusId: "nx-arjun", email: "arjun.sivakumar@asterion.example", role: "Reviewer" },
  { nexusId: "nx-shehan", email: "shehan.dissanayake@asterion.example", role: "Reviewer" },
  { nexusId: "nx-sanduni", email: "sanduni.herath@asterion.example", role: "Reviewer and Author" },
  { nexusId: "nx-nirmala", email: "nirmala.abeysekera@asterion.example", role: "Knowledge Steward" },
  { nexusId: "nx-ishara", email: "ishara.weerasinghe@asterion.example", role: "Supervisor, Nuwarawewa compressor inspection programme" },
  { nexusId: "nx-amara", email: "amara.perera@asterion.example", role: "Author (operations without a screen in this release)" },
  { nexusId: "nx-imran", email: "imran.mohideen@asterion.example", role: "Regional Lead (operations without a screen in this release)" },
];

export function parseAccountPasswords(raw: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of (raw ?? "").split(",")) {
    const at = pair.indexOf(":");
    if (at > 0) out[pair.slice(0, at).trim()] = pair.slice(at + 1).trim();
  }
  return out;
}
