import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHostClient } from "@getpaseo/client/node";

// Some of Paseo's own actions have no plugin call, so this connects to the host as a client does.
// The way to find the port and connect follows Paseo Message Edit, server/daemon.ts.
//   https://github.com/UESTC-Simon/paseo-message-edit @ 838b4dd, MIT License, Copyright Shiteng Lu
function address() {
	const home = process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo");
	const port = /:(\d+)$/.exec(JSON.parse(readFileSync(join(home, "paseo.pid"), "utf8")).listen ?? "")?.[1];
	if (!port) throw new Error("Paseo's port was not found.");
	return "127.0.0.1:" + port;
}

export const connectHost = (use: string) => createHostClient(address(), { clientId: "mira-" + use + "-" + randomUUID(), reconnect: { enabled: false } });
export type HostClient = ReturnType<typeof connectHost>;
