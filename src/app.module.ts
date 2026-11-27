import { Module } from '@nestjs/common';
import { InitCommand } from './cli/init.command.js';
import { VerifyCommand } from './cli/verify.command.js';
import { MappingConfigService } from './config/mapping-config.service.js';
import { DatabaseService } from './database/database.service.js';
import { InitService } from './init/init.service.js';
import { VerifierService } from './verification/verifier.service.js';

@Module({
  providers: [
    MappingConfigService,
    DatabaseService,
    VerifierService,
    InitService,
    VerifyCommand,
    InitCommand,
  ],
})
export class AppModule {}
