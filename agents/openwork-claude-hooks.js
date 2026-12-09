// OpenCode v2 plugin that runs Claude Code command hooks in OpenWork, whose
// Claude Code mode starts Claude Code with hooks off. bin/openwork-sync copies
// it to ~/.config/openwork-sync/claude-hooks/server.js and writes the hooks it
// runs to hooks.json beside it.
//
// - UserPromptSubmit: the hook's context is added to the session before the
//   model sees the prompt.
// - PostToolUse: the hook's context is appended to the tool's result, where
//   Claude Code shows it too.
//
// A hook gets Claude Code's JSON on stdin, with the engine's tool names and
// input mapped to Claude Code's (shell → Bash, write → Write, edit → Edit,
// read → Read); other tools match no PostToolUse hook. Its environment
// includes the env of Claude Code's user, project and local settings.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const config = JSON.parse(
  readFileSync(new URL('./hooks.json', import.meta.url), 'utf8')
)

const toClaude = {
  shell: (i) => ['Bash', { command: i.command }],
  write: (i) => ['Write', { file_path: i.path, content: i.content }],
  edit: (i) => [
    'Edit',
    { file_path: i.path, old_string: i.oldString, new_string: i.newString },
  ],
  read: (i) => ['Read', { file_path: i.path }],
}

// Read on every run, so a settings change applies to the next prompt, as in
// Claude Code; a file that is missing or not JSON adds nothing
function settingsEnv(dir) {
  const env = {}
  for (const file of [
    join(
      process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'),
      'settings.json'
    ),
    join(dir, '.claude', 'settings.json'),
    join(dir, '.claude', 'settings.local.json'),
  ]) {
    try {
      const vars = JSON.parse(readFileSync(file, 'utf8')).env
      if (vars && typeof vars === 'object' && !Array.isArray(vars))
        for (const [k, v] of Object.entries(vars))
          if (v !== null && typeof v !== 'object') env[k] = String(v)
    } catch {}
  }
  return env
}

// A hook runs in its own process group, so the timeout reaches whatever it
// started (security-guidance's bash runs python as a child); the result is
// read at exit, since a leftover child holding stdout open would delay close.
// Exit 2 feeds stderr back as context; in Claude Code it would also block a
// prompt, which this does not.
function run(hook, payload, cwd) {
  return new Promise((resolve) => {
    let out = ''
    let err = ''
    let done = false
    const finish = (text) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(text)
    }
    const child = spawn('/bin/sh', ['-c', hook.command], {
      cwd,
      detached: true,
      env: {
        ...process.env,
        ...settingsEnv(cwd),
        PATH: config.path,
        CLAUDE_PROJECT_DIR: cwd,
        ...(hook.root ? { CLAUDE_PLUGIN_ROOT: hook.root } : {}),
      },
    })
    const kill = () => {
      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {}
    }
    const timer = setTimeout(
      () => {
        kill()
        finish('')
      },
      (hook.timeout || 60) * 1000
    )
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', () => finish(''))
    child.on('exit', (code) => {
      // a moment for output still in the pipes, then nothing the hook left behind
      setTimeout(() => {
        kill()
        finish(code === 0 ? context(out) : code === 2 ? err.trim() : '')
      }, 100)
    })
    // a hook that exits without reading its input closes the pipe early
    child.stdin.on('error', () => {})
    child.stdin.end(JSON.stringify(payload))
  })
}

// Claude Code reads hookSpecificOutput.additionalContext from JSON output and
// takes plain stdout as context
function context(out) {
  const text = out.trim()
  if (!text.startsWith('{')) return text
  try {
    return JSON.parse(text).hookSpecificOutput?.additionalContext?.trim() ?? ''
  } catch {
    return text
  }
}

const matches = (hook, tool) => {
  if (!hook.matcher || hook.matcher === '*') return true
  try {
    return new RegExp(`^(?:${hook.matcher})$`).test(tool)
  } catch {
    return false
  }
}

export default {
  id: 'openwork-sync-claude-hooks',
  async setup(ctx) {
    const cwd = ctx.location?.directory ?? process.cwd()
    const base = (sessionID, event) => ({
      session_id: sessionID,
      transcript_path: '',
      cwd,
      hook_event_name: event,
    })
    const prompt = config.hooks.filter((h) => h.event === 'UserPromptSubmit')
    if (prompt.length) {
      await ctx.session.hook('prompt', async (input) => {
        for (const hook of prompt) {
          const text = await run(
            hook,
            {
              ...base(input.sessionID, 'UserPromptSubmit'),
              prompt: input.prompt?.text ?? '',
            },
            cwd
          )
          if (text)
            await ctx.session
              .synthetic({
                sessionID: input.sessionID,
                text,
                description: hook.label,
                resume: false,
              })
              .catch(() => {})
        }
      })
    }
    const post = config.hooks.filter((h) => h.event === 'PostToolUse')
    if (post.length) {
      await ctx.tool.hook('execute.after', async (event) => {
        const map = toClaude[event.tool]
        if (!map || event.status !== 'completed' || !event.result) return
        const [tool, toolInput] = map(event.input ?? {})
        const notes = []
        for (const hook of post.filter((h) => matches(h, tool))) {
          const text = await run(
            hook,
            {
              ...base(event.sessionID, 'PostToolUse'),
              tool_name: tool,
              tool_input: toolInput,
              tool_response: {},
            },
            cwd
          )
          if (text) notes.push(text)
        }
        if (!notes.length) return
        const note = notes.join('\n\n')
        event.result = {
          ...event.result,
          output: `${event.result.output ?? ''}\n\n${note}`,
          content: [
            ...(event.result.content ?? []),
            { type: 'text', text: note },
          ],
        }
      })
    }
  },
}
