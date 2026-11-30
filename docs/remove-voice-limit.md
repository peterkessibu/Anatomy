# Remove the free voice limit

Anatomy Lab gives each account **5 free minutes** of voice on the host's Deepgram key, with a welcome screen to claim them and a countdown in the header. If you're running your own copy and want voice to be unlimited for everyone, paste the prompt below into your AI coding agent (Claude Code, Cursor, Copilot, and so on) from the root of this repo.

The prompt removes only the limit. Voice, Ask Mambo, Explain, and the optional own-keys fields in Settings keep working. Every voice session then runs on **your** `DEEPGRAM_API_KEY`, so Deepgram bills you for all of it.

---

## Prompt

```text
Remove the free voice-minutes limit from this Anatomy Lab repo so every signed-in user gets unlimited voice on
the server's DEEPGRAM_API_KEY. Keep everything else working: voice, Ask Mambo chat, Explain, sign-in, and the
optional "API keys" fields in the Settings (gear) dropdown, which still let a user run on their own keys.

Before editing anything in convex/, read convex/_generated/ai/guidelines.md and follow it.

Remove these pieces of the quota:

1. convex/voice.ts
   - Delete FREE_VOICE_SECONDS, MAX_BEAT_SECONDS, VOICE_QUOTA_EXHAUSTED, usageValidator, usageOf, usageRow,
     and the functions getVoiceUsage, startSession, recordVoiceUsage, and claimFreeVoice.
   - In createToken, delete the `ctx.runMutation(internal.voice.startSession, ...)` call. Keep the sign-in check,
     the DEEPGRAM_API_KEY check, and the Deepgram token request exactly as they are.
   - Remove imports that are now unused.

2. convex/schema.ts
   - Delete the voiceUsage table.
   - If the deployment already has rows in voiceUsage, Convex may refuse to push the schema. In that case tell me
     to clear the voiceUsage table in the Convex dashboard first, rather than keeping the quota code.

3. convex/voice.test.ts
   - Delete the quota tests: usage needs a signed-in user, a new account starts with five free minutes, claiming
     the free minutes, beats count server time, and no token once the free minutes are used. Delete the `seed`
     helper and any now-unused imports. Keep the original createToken tests.

4. src/lib/voiceMeter.ts
   - Delete the whole file, and remove every import of it.

5. src/main.tsx
   - Delete the setVoiceMeter({...}) call and the VoiceQuotaError branch inside setVoiceTokenSource.

6. src/components/VoiceMic.tsx
   - Delete the metering: the `meter`, `setRemaining`, `beatTimer`, and `metering` variables, the `quotaUsed`,
     `stopMeter`, and `startMeter` functions, the BEAT_MS constant, the `meter.usage()` effect, the effect that
     restarts a metered session when a Deepgram key is added, and the VoiceQuotaError branches in `start` and
     `submitText`. Also delete the stopMeter() call in closeSession and the startMeter() call in ensureSession.
   - Keep the useByoKeys/getKeys use elsewhere if anything still needs it; otherwise remove the import.

7. src/components/VoiceTimer.tsx
   - Delete the file, and remove <VoiceTimer /> and its import from src/App.tsx.

8. The welcome screen that claims the minutes
   - In src/components/Onboarding.tsx, delete VoiceWelcome and CLAIMED_DELAY_MS.
   - In src/App.tsx, delete the `welcome` state, its useEffect, and the block that renders <LabOpening /> or
     <VoiceWelcome /> while `welcome !== 'done'`. After sign-in the lab should open directly.

9. src/lib/agentSession.ts
   - Keep voiceCredential (it picks the user's own Deepgram key when one is set). The `metered` field can stay
     or go; if you remove it, update the AgentSession type, the returned object, and src/lib/agentSession.test.ts.

10. src/components/SettingsMenu.tsx
    - Reword the intro so it no longer mentions 5 free minutes. For example: "Voice, Ask Mambo, and Explain run
      on this lab's keys. You can use your own Deepgram or Together AI key instead; they are kept in this tab
      only."

11. src/index.css
    - Delete the .voice-timer rules and the .welcome-card / .welcome-badge rules.

12. Docs
    - README.md: delete the "Free voice minutes and your own keys" section's quota text, but keep a short note
      that users can add their own keys in Settings and that keys are never saved. Remove the "5 free minutes"
      mentions in the feature list and the keys table, and the link to docs/remove-voice-limit.md.
    - .env.example: delete the comment about 300 s of free voice.
    - Delete docs/remove-voice-limit.md.

Then verify, and fix anything that fails:
- npx tsc -p tsconfig.app.json --noEmit
- npx tsc -p convex --noEmit
- npm test
- Search the repo (excluding node_modules) for: voiceUsage, FREE_VOICE_SECONDS, VoiceQuotaError, voiceMeter,
  VoiceTimer, VoiceWelcome, claimFreeVoice, recordVoiceUsage, getVoiceUsage. Nothing should remain.

Finally, tell me to run `npx convex dev` (and `npx convex deploy` for production) so the schema and functions
update, and summarize what you changed.
```

---

## Afterwards

1. Run `npx convex dev` to update your dev deployment. For production, run `npx convex deploy`, or let your Vercel build do it.
2. Sign in and start voice. There should be no countdown in the header and no welcome screen, and voice shouldn't stop at five minutes.
3. Keep an eye on usage in the [Deepgram console](https://console.deepgram.com). With the limit gone, every session is billed to your key.
