import type { EmploymentStatus } from "@/shared";

export interface DirectoryFixture {
  employment: Record<string, EmploymentStatus>;
  clientAuthorised: Record<string, string[]>;
  projectMembership: Record<string, string[]>;
}

const asterionStaff = [
  "nx-amara", "nx-arjun", "nx-dilini", "nx-imran", "nx-ishara", "nx-jaya", "nx-kasun",
  "nx-lahiru", "nx-nirmala", "nx-nuwan", "nx-sanduni", "nx-shehan",
];

export const directoryFixture: DirectoryFixture = {
  employment: {
    ...Object.fromEntries(asterionStaff.map((id) => [id, "Active" as const])),
    "nx-tharushi": "Active",
    "nx-malith": "Active",
  },
  clientAuthorised: {
    "ORG-NWE": ["nx-jaya", "nx-lahiru", "nx-tharushi", "nx-nuwan", "nx-dilini", "nx-ishara", "nx-nirmala"],
    "ORG-CRE": ["nx-tharushi", "nx-nuwan", "nx-kasun"],
  },
  projectMembership: {
    "nx-dilini": ["PRJ-NW-101"],
    "nx-ishara": ["PRJ-NW-101"],
    "nx-kasun": ["PRJ-CR-202"],
    "nx-jaya": ["PRJ-NW-101"],
    "nx-lahiru": ["PRJ-NW-101"],
    "nx-tharushi": ["PRJ-NW-101", "PRJ-CR-202"],
    "nx-nuwan": ["PRJ-CR-202", "PRJ-NW-101"],
  },
};
