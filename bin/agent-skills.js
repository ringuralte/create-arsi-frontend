import { execa } from 'execa'

// GitHub-hosted skills per scaffold choice. TanStack Router and Table ship their skills
// inside node_modules (TanStack Intent), so they need no download here.
const uiSkills = {
  mantine: {
    source: 'mantinedev/skills',
    skills: ['mantine-form', 'mantine-combobox', 'mantine-custom-components'],
  },
  'shadcn-tailwind': { source: 'shadcn-ui/ui', skills: ['shadcn'] },
}
const reactRouterSkills = { source: 'remix-run/react-router', skills: ['react-router'] }

export const defaultAgents = ['claude-code', 'codex']

export function skillSourcesFor({ routing, ui }) {
  const sources = []
  if (uiSkills[ui]) sources.push(uiSkills[ui])
  if (routing !== 'tanstack-router') sources.push(reactRouterSkills)
  return sources
}

// Exact version: the runner downloads and executes it during scaffolding, outside any lockfile.
// `pnpm check:versions` reports when it falls behind.
export const skillsPackage = 'skills@1.10.1'

export function skillRunner(packageManager) {
  if (packageManager === 'npm') return ['npx', ['--yes', skillsPackage]]
  return [packageManager, ['dlx', skillsPackage]]
}

// Writes .agents/skills/<name> (read by Codex), .claude/skills symlinks and skills-lock.json.
export async function installAgentSkills({ targetDir, routing, ui, packageManager, agents }) {
  const sources = skillSourcesFor({ routing, ui })
  if (!sources.length) return []
  const [command, prefix] = skillRunner(packageManager)
  const agentArgs = agents.flatMap((agent) => ['--agent', agent])
  for (const { source, skills } of sources) {
    const skillArgs = skills.flatMap((skill) => ['--skill', skill])
    await execa(command, [...prefix, 'add', source, ...skillArgs, ...agentArgs, '--yes'], {
      cwd: targetDir,
      stdio: 'inherit',
    })
  }
  return sources.flatMap((entry) => entry.skills)
}
