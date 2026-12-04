export class RegistrationError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
  }
}
