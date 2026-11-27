import { readFile, writeFile } from 'node:fs/promises';
import { Injectable } from '@nestjs/common';
import { MtcError, toErrorMessage } from '../common/errors.js';
import { parseMappingConfig } from './mapping.parser.js';
import { toConfigFile } from './mapping.serializer.js';
import type { MappingConfig } from './mapping.types.js';

@Injectable()
export class MappingConfigService {
  async load(filePath: string): Promise<MappingConfig> {
    const text = await this.readFileText(filePath);

    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw new MtcError(`${filePath} is not valid JSON: ${toErrorMessage(error)}`);
    }

    return parseMappingConfig(raw);
  }

  /** Writes the config as JSON. Refuses to replace an existing file unless told to. */
  async save(filePath: string, config: MappingConfig, overwrite: boolean): Promise<void> {
    const text = `${JSON.stringify(toConfigFile(config), null, 2)}\n`;

    try {
      await writeFile(filePath, text, { encoding: 'utf8', flag: overwrite ? 'w' : 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new MtcError(`${filePath} already exists. Use --force to overwrite it`);
      }
      throw new MtcError(`Could not write "${filePath}": ${toErrorMessage(error)}`);
    }
  }

  private async readFileText(filePath: string): Promise<string> {
    try {
      return await readFile(filePath, 'utf8');
    } catch (error) {
      throw new MtcError(`Could not read config file "${filePath}": ${toErrorMessage(error)}`);
    }
  }
}
