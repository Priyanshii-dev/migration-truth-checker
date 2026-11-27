import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { type BuildResult, buildConfig } from './config-builder.js';

@Injectable()
export class InitService {
  constructor(private readonly databases: DatabaseService) {}

  /** Reads both schemas and proposes a mapping config. Nothing is written here. */
  async generate(sourceSchema: string, targetSchema: string): Promise<BuildResult> {
    const [source, target] = await Promise.all([
      this.databases.source.readCatalog(sourceSchema),
      this.databases.target.readCatalog(targetSchema),
    ]);
    return buildConfig(source, target);
  }
}
