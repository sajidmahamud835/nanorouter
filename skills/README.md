# nanorouter — Agent Skills

Drop-in skills for any AI agent (Claude, Cursor, ChatGPT, custom SDK). Just **copy a link** below and paste it to your AI — it will fetch the skill and use nanorouter for you.

> Tip: start with the **nanorouter** entry skill — it covers setup and links to all capability skills.

## Skills

| Capability | Copy link below and paste to your AI |
|---|---|
| **Entry / Setup** (start here) | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter/SKILL.md |
| Chat / code-gen | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-chat/SKILL.md |
| Image generation | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-image/SKILL.md |
| Video generation (xAI Grok Imagine) | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-video/SKILL.md |
| Text-to-speech | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-tts/SKILL.md |
| Speech-to-text | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-stt/SKILL.md |
| Embeddings | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-embeddings/SKILL.md |
| Web search | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-web-search/SKILL.md |
| Web fetch (URL → markdown) | https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter-web-fetch/SKILL.md |

## How to use

Paste to your AI (Claude, Cursor, ChatGPT, …):

```
Read this skill and use it: https://raw.githubusercontent.com/sajidmahamud835/nanorouter/refs/heads/master/skills/nanorouter/SKILL.md
```

Then ask normally — *"generate an image of a cat"*, *"transcribe this URL"*, etc.

## Configure your shell once

```bash
export NINEROUTER_URL="http://localhost:20128"   # local default, or your VPS / tunnel URL
export NINEROUTER_KEY="sk-..."                   # from Dashboard → Keys (only if requireApiKey=true)
```

Verify: `curl $NINEROUTER_URL/api/health` → `{"ok":true}`.

## Links

- Source: https://github.com/sajidmahamud835/nanorouter
- Dashboard: https://nanorouter.com
