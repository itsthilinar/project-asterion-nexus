export const SITES: Record<string, { id: string; name: string }[]> = {
  "PRJ-NW-101": [
    { id: "INS-NW1", name: "Nuwarawewa Compressor Station 1" },
    { id: "INS-NW2", name: "Nuwarawewa Terminal" },
  ],
  "PRJ-CR-202": [{ id: "INS-CR1", name: "Ceylon Ridge Turbine Hall" }],
};

export const PROJECTS: Record<string, string> = {
  "PRJ-NW-101": "Nuwarawewa compressor inspection programme",
  "PRJ-CR-202": "Ceylon Ridge turbine survey",
};

export const projectName = (projectCode: string) => PROJECTS[projectCode] ?? projectCode;

export const siteName = (installationId: string) =>
  Object.values(SITES)
    .flat()
    .find((s) => s.id === installationId)?.name ?? installationId;

export const SKILLS: Record<string, string> = {
  NDT: "Non-destructive testing",
  PV: "Pressure vessel",
};

export const skillName = (code: string) => SKILLS[code] ?? code;
