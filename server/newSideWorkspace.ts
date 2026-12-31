import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir, mkdtemp } from "node:fs/promises";

// A display name is never a path. A unique directory keeps duplicate titles isolated.
export async function newSideWorkspace(title:string, create:(path:string)=>Promise<string>,
	home=process.env.PASEO_HOME?.trim() || join(homedir(), ".paseo")) {
	const root = join(home, "mira-workspaces");
	await mkdir(root, {recursive:true});
	const slug = Array.from(title.normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu,"-")).slice(0,36).join("");
	const path = await mkdtemp(join(root, (slug || "workspace") + "-"));
	const id = await create(path);
	return {id,title,path};
}
