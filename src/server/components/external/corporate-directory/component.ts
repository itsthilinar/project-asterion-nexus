import { DirectoryUnavailable } from "../../../lib/errors.ts";
import { directoryFixture, type DirectoryFixture } from "./fixture.ts";
import type { IDirectory } from "./interface.ts";

// Stand-in for the real Corporate Directory (CW1 A2), answering from a fixture.
export class CorporateDirectory implements IDirectory {
  readonly #data: DirectoryFixture;
  readonly #remoteSwitch?: () => Promise<boolean>;
  available = true;

  constructor(data: DirectoryFixture = directoryFixture, remoteSwitch?: () => Promise<boolean>) {
    this.#data = data;
    this.#remoteSwitch = remoteSwitch;
  }

  async #answer<T>(value: T) {
    // When the directory is marked down, every lookup throws and callers refuse access.
    if (!this.available || (this.#remoteSwitch && !(await this.#remoteSwitch()))) throw new DirectoryUnavailable();
    return value;
  }

  getEmploymentStatus(nexusId: string) {
    return this.#answer(this.#data.employment[nexusId] ?? null);
  }

  getProjectMembership(nexusId: string) {
    return this.#answer(this.#data.projectMembership[nexusId] ?? []);
  }

  isClientAuthorised(clientId: string, nexusId: string) {
    return this.#answer(this.#data.clientAuthorised[clientId]?.includes(nexusId) ?? false);
  }
}
