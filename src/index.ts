import "dotenv/config";
import { createProgram } from "./cli/index.js";

async function main(): Promise<void> {
  const program = createProgram();
  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`\n[md2ppt error] ${message}`);
  process.exitCode = 1;
});
