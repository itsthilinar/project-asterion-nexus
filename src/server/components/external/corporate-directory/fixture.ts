import type { EmploymentStatus } from "@/shared";

export interface DirectoryFixture {
  employment: Record<string, EmploymentStatus>;
  clientAuthorised: Record<string, string[]>;
  projectMembership: Record<string, string[]>;
}

const asterionStaff = [
  "nx-amara", "nx-ben", "nx-chen", "nx-dina", "nx-elena", "nx-farid", "nx-grace",
  "nx-hiro", "nx-isla", "nx-jaya", "nx-kwame", "nx-marco",
];

export const directoryFixture: DirectoryFixture = {
  employment: {
    ...Object.fromEntries(asterionStaff.map((id) => [id, "Active" as const])),
    "nx-lena": "Active",
    "nx-pieter": "Active",
  },
  clientAuthorised: {
    "ORG-NWE": ["nx-jaya", "nx-kwame", "nx-lena", "nx-marco", "nx-grace", "nx-isla", "nx-elena"],
    "ORG-CRE": ["nx-lena", "nx-marco", "nx-hiro"],
  },
  projectMembership: {
    "nx-grace": ["PRJ-NW-101"],
    "nx-isla": ["PRJ-NW-101"],
    "nx-hiro": ["PRJ-CR-202"],
    "nx-jaya": ["PRJ-NW-101"],
    "nx-kwame": ["PRJ-NW-101"],
    "nx-lena": ["PRJ-NW-101", "PRJ-CR-202"],
    "nx-marco": ["PRJ-CR-202", "PRJ-NW-101"],
  },
};
