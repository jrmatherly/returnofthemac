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
// read → Read); other tools match no PostToolUse hook.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'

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

function run(hook, payload, cwd) {
  return new Promise((resolve) => {
    let out = ''
    let err = ''
    const child = spawn('/bin/sh', ['-c', hook.command], {
      cwd,
      env: {
        ...process.env,
        PATH: config.path,
        CLAUDE_PROJECT_DIR: cwd,
        ...(hook.root ? { CLAUDE_PLUGIN_ROOT: hook.root } : {}),
      },
    })
    const timer = setTimeout(
      () => child.kill('SIGTERM'),
      (hook.timeout || 60) * 1000
    )
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', () => resolve(''))
    child.on('close', (code) => {
      clearTimeout(timer)
      // exit 2 is Claude Code's "feed stderr back to the model"
      resolve(code === 0 ? context(out) : code === 2 ? err.trim() : '')
    })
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

const matches = (hook, tool) =>
  !hook.matcher ||
  hook.matcher === '*' ||
  new RegExp(`^(?:${hook.matcher})$`).test(tool)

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
