// Thrown when a business rule (BR1 to BR14) says no. The rule id ends up in the API response.
export class RuleViolation extends Error {
  readonly rule: string;
  constructor(rule: string, message: string) {
    super(message);
    this.name = "RuleViolation";
    this.rule = rule;
  }
}

export class NotFound extends Error {
  constructor(what: string, id: string) {
    super(`${what} ${id} not found`);
    this.name = "NotFound";
  }
}

export class InvalidState extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidState";
  }
}

export class DirectoryUnavailable extends Error {
  constructor() {
    super("Corporate Directory unavailable, so access is refused");
    this.name = "DirectoryUnavailable";
  }
}

export class Forbidden extends Error {
  readonly rule?: string;
  constructor(message: string, rule?: string) {
    super(message);
    this.name = "Forbidden";
    this.rule = rule;
  }
}

export class Unauthenticated extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Unauthenticated";
  }
}

export class BadRequest extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequest";
  }
}

export class TooManyAttempts extends Error {
  constructor() {
    super("Too many failed sign-in attempts. Try again in 15 minutes.");
    this.name = "TooManyAttempts";
  }
}
