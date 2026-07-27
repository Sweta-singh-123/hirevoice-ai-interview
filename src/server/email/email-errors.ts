/**
 * Email system errors.
 */

export class EmailError extends Error {
  constructor(
    public provider: string,
    message: string,
    public code: string = "UNKNOWN",
  ) {
    super(message);
    this.name = "EmailError";
  }
}

export class ResendError extends EmailError {
  constructor(message: string, code: string = "RESEND_ERROR") {
    super("resend", message, code);
    this.name = "ResendError";
  }
}

export class ConsoleEmailError extends EmailError {
  constructor(message: string) {
    super("console", message, "CONSOLE_ERROR");
    this.name = "ConsoleEmailError";
  }
}

export class EmailNotConfiguredError extends EmailError {
  constructor(provider: string) {
    super(provider, `Email provider "${provider}" is not configured.`);
    this.name = "EmailNotConfiguredError";
  }
}

export class InvalidEmailError extends EmailError {
  constructor(email: string) {
    super("validation", `Invalid email address: ${email}`, "INVALID_EMAIL");
    this.name = "InvalidEmailError";
  }
}
