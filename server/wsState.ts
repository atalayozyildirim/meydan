import type { Client } from "./wsTypes";

export const clients = new Map<string, Client>();
export const waitingQueue: string[] = [];
export const wsConnectionsByIp = new Map<string, number>();
