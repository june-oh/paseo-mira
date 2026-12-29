import { createContext } from "react";
export type Requests = ReadonlyMap<string, "permission" | "question" | "helpers" | "seen" | "followup">;
export const noRequests: Requests = new Map();
export const Questions = createContext<Requests>(noRequests);
