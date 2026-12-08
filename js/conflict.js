export class ConflictError extends Error {
  constructor(filename) {
    super(`"${filename}" was changed on another device since it was last loaded.`);
    this.name = "ConflictError";
    this.filename = filename;
  }
}
