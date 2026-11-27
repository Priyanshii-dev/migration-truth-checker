#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { CommandFactory } from 'nest-commander';
import { AppModule } from './app.module.js';

// Load settings from a .env file in the current folder, if there is one.
// Variables already set in the shell take priority over the file.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

await CommandFactory.run(AppModule, {
  cliName: 'mtc',
  logger: ['error', 'warn'],
});
