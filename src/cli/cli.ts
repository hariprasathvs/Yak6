/**
 * Main CLI interface for yak6
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { Yak6Commands } from './commands';

const program = new Command();

program
  .name('yak6')
  .description('YAML-based performance testing CLI tool for k6')
  .version('1.0.0');

// Run command
program
  .command('run <yaml-file>')
  .description('Parse YAML, generate TS, compile JS, and execute k6 test')
  .option('-o, --output <path>', 'Output path for generated JavaScript file')
  .option('--vus <number>', 'Override virtual users count')
  .option('--duration <duration>', 'Override test duration (e.g., 30s, 5m)')
  .option('--iterations <number>', 'Override number of iterations')
  .option('--dry-run', 'Perform a dry run without executing the test')
  .option('-v, --verbose', 'Enable verbose output')
  .action(async (yamlFile, options) => {
    const commands = new Yak6Commands();
    await commands.run(yamlFile, options);
  });

// Compile command
program
  .command('compile <yaml-file>')
  .description('Parse YAML and compile to JavaScript without running')
  .option('-o, --output <path>', 'Output path for generated JavaScript file')
  .option('-v, --verbose', 'Enable verbose output')
  .action(async (yamlFile, options) => {
    const commands = new Yak6Commands();
    await commands.compile(yamlFile, options);
  });

// Validate command
program
  .command('validate <yaml-file>')
  .description('Validate YAML configuration without generating code')
  .option('-v, --verbose', 'Enable verbose output')
  .action(async (yamlFile, options) => {
    const commands = new Yak6Commands();
    await commands.validate(yamlFile, options);
  });


// Error handling
program.on('command:*', () => {
  console.error(chalk.red(`Invalid command: ${program.args.join(' ')}`));
  console.log(chalk.gray('See --help for available commands'));
  process.exit(1);
});

// Parse command line arguments
program.parse();

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
