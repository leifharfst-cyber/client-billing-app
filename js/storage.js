// Picks where data lives: OneDrive (via Microsoft sign-in) once config.js is
// filled in, otherwise the local Python server.
import { isGraphConfigured } from "./config.js";
import * as graph from "./graph.js";
import * as local from "./localstore.js";

export { ConflictError } from "./conflict.js";

export const usingOneDrive = isGraphConfigured();
const backend = usingOneDrive ? graph : local;

export const readJsonFile = (...args) => backend.readJsonFile(...args);
export const writeJsonFile = (...args) => backend.writeJsonFile(...args);
