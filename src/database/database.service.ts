import { Injectable } from '@nestjs/common';
import { PostgresClient } from './postgres.client.js';

/** Holds the two connections a verification run needs. They may point at the same server or database. */
@Injectable()
export class DatabaseService {
  readonly source = new PostgresClient('source');
  readonly target = new PostgresClient('target');

  async connect(sourceUri: string, targetUri: string): Promise<void> {
    await this.source.connect(sourceUri);
    await this.target.connect(targetUri);
  }

  async disconnect(): Promise<void> {
    await Promise.allSettled([this.source.disconnect(), this.target.disconnect()]);
  }
}
