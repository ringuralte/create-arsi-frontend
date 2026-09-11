#!/usr/bin/env node

import path from 'node:path'

import chalk from 'chalk'
import { Command } from 'commander'
import { execa } from 'execa'
import fs from 'fs-extra'
import inquirer from 'inquirer'
import ora from 'ora'

import { defaultAgents, installAgentSkills, skillSourcesFor } from './agent-skills.js'
import { routingOptions, scaffoldProject, uiOptions, validProjectName } from './scaffold.js'

const manifest = await fs.readJson(new URL('../package.json', import.meta.url))
const program = new Command()

async function choose(name, message, choices, value, nonInteractive) {
  if (value !== undefined) return value
  if (nonInteractive) return choices[0].value ?? choices[0]
  const answers = await inquirer.prompt([{ type: 'select', name, message, choices }])
  return answers[name]
}

program
  .name('create-arsi-app')
  .description('Scaffold the Arsi frontend reference stack')
  .version(manifest.version)
  .argument('[project-name]', 'Lowercase directory and package name')
  .option('--routing <routing>', routingOptions.map((option) => option.value).join(', '))
  .option('--ui <ui>', uiOptions.map((option) => option.value).join(', '))
  .option('--render-mode <mode>', 'spa or ssr (framework routing only)')
  .option('--package-manager <manager>', 'pnpm, npm or yarn')
  .option('--skip-install', 'Skip dependency installation')
  .option('--skip-git', 'Skip git initialization')
  .option('--skip-volta', 'Skip Volta version pinning')
  .option('--skip-skills', 'Skip installing agent skills for the chosen libraries')
  .option(
    '--agents <agents>',
    `Comma-separated agents to install skills for (default: ${defaultAgents.join(',')})`
  )
  .option('-y, --yes', 'Use defaults for unanswered prompts')
  .action(async (projectName, options) => {
    let spinner
    try {
      let name = projectName
      if (!name) {
        if (options.yes) name = 'my-arsi-app'
        else {
          const answer = await inquirer.prompt([
            {
              type: 'input',
              name: 'name',
              message: 'Project name?',
              default: 'my-arsi-app',
              validate: (value) =>
                validProjectName(value) || 'Use lowercase letters, numbers, hyphens or underscores',
            },
          ])
          name = answer.name
        }
      }
      if (!validProjectName(name)) throw new Error('Invalid project name')
      const routing = await choose(
        'routing',
        'Routing setup?',
        routingOptions,
        options.routing,
        options.yes
      )
      const renderMode = routing.startsWith('rr-')
        ? await choose(
            'renderMode',
            'Rendering mode?',
            [
              { name: 'SPA', value: 'spa' },
              { name: 'SSR', value: 'ssr' },
            ],
            options.renderMode,
            options.yes
          )
        : (options.renderMode ?? 'spa')
      const ui = await choose('ui', 'UI framework?', uiOptions, options.ui, options.yes)
      const packageManager = await choose(
        'packageManager',
        'Package manager?',
        ['pnpm', 'npm', 'yarn'],
        options.packageManager,
        options.yes
      )
      let initGit = !options.skipGit
      if (initGit && !options.yes) {
        initGit = (
          await inquirer.prompt([
            {
              type: 'confirm',
              name: 'git',
              message: 'Initialize Git on a dev branch?',
              default: true,
            },
          ])
        ).git
      }
      let useVolta = false
      if (!options.skipVolta && !options.yes) {
        try {
          await execa('volta', ['--version'])
          useVolta = (
            await inquirer.prompt([
              {
                type: 'confirm',
                name: 'volta',
                message: 'Pin the current Node version with Volta?',
                default: true,
              },
            ])
          ).volta
        } catch {
          /* Volta is optional. */
        }
      }
      // Skills need network and git like `install` does; keep them out of --skip-install runs
      // unless the caller asked for agents explicitly.
      const agents = options.agents
        ? options.agents
            .split(',')
            .map((agent) => agent.trim())
            .filter(Boolean)
        : defaultAgents
      const skillNames = skillSourcesFor({ routing, ui }).flatMap((entry) => entry.skills)
      let installSkills =
        skillNames.length > 0 && !options.skipSkills && (!options.skipInstall || options.agents)
      if (installSkills && !options.yes) {
        installSkills = (
          await inquirer.prompt([
            {
              type: 'confirm',
              name: 'skills',
              message: `Install agent skills for ${agents.join(', ')} (${skillNames.join(', ')})?`,
              default: true,
            },
          ])
        ).skills
      }
      const targetDir = path.resolve(name)
      spinner = ora('Creating project…').start()
      await scaffoldProject({
        targetDir,
        projectName: name,
        routing,
        ui,
        renderMode,
        packageManager,
      })
      spinner.succeed('Project files created')
      if (initGit) {
        try {
          await execa('git', ['init', '-b', 'dev'], { cwd: targetDir })
        } catch (error) {
          initGit = false
          console.warn(`Git initialization failed: ${error.message}`)
        }
      }
      if (useVolta) {
        try {
          await execa('volta', ['pin', `node@${process.versions.node}`], { cwd: targetDir })
        } catch (error) {
          console.warn(`Volta pinning failed: ${error.message}`)
        }
      }
      if (!options.skipInstall) {
        try {
          await execa(packageManager, ['install'], { cwd: targetDir, stdio: 'inherit' })
          await execa(packageManager, ['run', 'format'], { cwd: targetDir, stdio: 'inherit' })
        } catch (error) {
          console.error(
            `Setup failed; files are preserved at ${targetDir}. Run ${packageManager} install and ${packageManager} run format there.`
          )
          throw error
        }
      }
      // Installed before the initial commit so .agents/skills and skills-lock.json ship with
      // every clone.
      let installedSkills = []
      if (installSkills) {
        try {
          installedSkills = await installAgentSkills({
            targetDir,
            routing,
            ui,
            packageManager,
            agents,
          })
        } catch (error) {
          console.warn(
            `Agent skills were not installed: ${error.message}. Run the scaffolder again with network access or add them later with npx skills add.`
          )
        }
      }
      if (initGit) {
        try {
          await execa('git', ['add', '.'], { cwd: targetDir })
          await execa('git', ['commit', '-m', 'chore: scaffold frontend'], { cwd: targetDir })
        } catch (error) {
          console.warn(`Initial commit skipped: ${error.message}`)
        }
      }
      console.log(chalk.green(`\nCreated ${name}: ${routing} + ${ui}, TypeScript 7 and Oxc.`))
      if (installedSkills.length) {
        console.log(
          `Agent skills in .agents/skills: ${installedSkills.join(', ')} (update with npx skills update -y).`
        )
      }
      console.log(
        'Agent instructions: AGENTS.md (fill in the Project section once requirements are known).'
      )
      console.log(
        `\n  cd ${name}\n${options.skipInstall ? `  ${packageManager} install\n` : ''}  ${packageManager} run dev\n`
      )
    } catch (error) {
      spinner?.fail('Setup did not complete')
      console.error(chalk.red(error.message))
      process.exitCode = 1
    }
  })

await program.parseAsync()
