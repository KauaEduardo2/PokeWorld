import { execFileSync } from "node:child_process";

export default function globalSetup() {
  execFileSync(
    process.execPath,
    ["--env-file=.env.test", "--conditions=react-server", "--import", "tsx", "tests/e2e/seed.ts"],
    { stdio: "inherit" },
  );
}
