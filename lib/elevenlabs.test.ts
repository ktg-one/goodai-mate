import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Goodie voice uses the exact agent_8501m0h2hvh0edr99jkqzr4rw53n agent ID from lib/elevenlabs", () => {
  const voicePath = path.join(process.cwd(), "components/studio/goodie/GoodieVoice.tsx");
  assert.ok(fs.existsSync(voicePath), "components/studio/goodie/GoodieVoice.tsx must exist");
  const voice = fs.readFileSync(voicePath, "utf-8");

  const configFilePath = path.join(process.cwd(), "lib/elevenlabs.ts");
  assert.ok(fs.existsSync(configFilePath), "lib/elevenlabs.ts must exist");
  const configContent = fs.readFileSync(configFilePath, "utf-8");

  assert.ok(
    configContent.includes('export const ELEVENLABS_AGENT_ID = "agent_8501m0h2hvh0edr99jkqzr4rw53n";'),
    "ELEVENLABS_AGENT_ID constant must be set to agent_8501m0h2hvh0edr99jkqzr4rw53n"
  );
  assert.ok(
    voice.includes('import { ELEVENLABS_AGENT_ID } from "@/lib/elevenlabs";') &&
      voice.includes("agentId: ELEVENLABS_AGENT_ID"),
    "GoodieVoice must start sessions with the shared ELEVENLABS_AGENT_ID"
  );
});

test("The ElevenLabs embed widget is no longer mounted by the Goodie widget", () => {
  for (const file of ["components/studio/ElevenLabsMascot.tsx", "components/studio/goodie/GoodieVoice.tsx"]) {
    const content = fs.readFileSync(path.join(process.cwd(), file), "utf-8");
    assert.ok(!content.includes("<elevenlabs-convai"), `${file} must not render the embed element`);
    assert.ok(!content.includes("ELEVENLABS_EMBED_SRC"), `${file} must not load the embed script`);
  }
});
