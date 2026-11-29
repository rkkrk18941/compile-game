// Usage: node tools/shared-snapshot.mjs seal|status profile.json input.json
import { readFile } from "node:fs/promises";
import { openShared, sealShared, sharedThread } from "../js/shared-codec.js";

async function main() {
  const [command, profilePath, inputPath] = process.argv.slice(2);
  if (!["seal", "status"].includes(command) || !profilePath || !inputPath) {
    throw new Error("使い方: node tools/shared-snapshot.mjs seal|status profile.json input.json");
  }
  const profile = JSON.parse(await readFile(profilePath, "utf8"));
  const input = JSON.parse(await readFile(inputPath, "utf8"));
  if (command === "status") {
    const snapshot = await openShared(profile.id, profile.key, input);
    const thread = sharedThread(snapshot);
    if (thread.id !== profile.threadId) throw new Error("スレッドIDが一致しません");
    console.log(snapshot.exportedAt);
    return;
  }

  const match = input?.threads?.filter((thread) => thread.id === profile.threadId) ?? [];
  if (match.length !== 1) throw new Error("指定スレッドを1件に絞れません");
  const snapshot = { app: input.app, v: input.v, exportedAt: input.exportedAt, threads: match };
  const envelope = await sealShared(profile.id, profile.key, snapshot);
  console.log(JSON.stringify(envelope));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
