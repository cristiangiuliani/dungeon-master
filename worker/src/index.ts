import { type Env, handle } from './handler'

// The AI proxy of Quest Chronicler, a Cloudflare Worker: it keeps the keys of the AI services and
// turns the players' choices into a quest draft. See docs/quest-generation.md.
export default {
  fetch: (request: Request, env: Env) => handle(request, env),
}
