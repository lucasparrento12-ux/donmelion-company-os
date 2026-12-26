import 'reflect-metadata';
import { type INestApplication, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { checkKey } from '@donmelion/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { AuthController } from './auth';
import { Bus, Db, Errors, Guard, type Req } from './base';
import { FinanceController, ImportController, InventoryController, SalesController } from './commerce';
import { resourceController, RESOURCES } from './resources';
import { AgentsController, AIController, AutomationRunsController, CompanyController, NotificationsController, Realtime, ReportsController } from './system';

// Rotas mais específicas primeiro: "customers/reviews" antes de "customers/:id".
@Module({ controllers: [AuthController, CompanyController, ImportController, InventoryController, SalesController, FinanceController, ReportsController, NotificationsController, AutomationRunsController, AgentsController, AIController, ...[...RESOURCES].sort((a, b) => b.path.length - a.path.length).map(resourceController)], providers: [Db, Bus, Realtime, { provide: APP_GUARD, useClass: Guard }, { provide: APP_FILTER, useClass: Errors }] })
export class AppModule {}

export async function createApp(quiet = false): Promise<INestApplication> {
  checkKey(); const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: quiet ? ['error'] : ['log', 'warn', 'error'] });
  app.set('trust proxy', Number(process.env.TRUST_PROXY || 0)); app.useBodyParser('json', { limit: '6mb' }); app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'] } } }), cookieParser());
  app.use((req: Req, res: any, next: () => void) => { const id = randomUUID(), t = Date.now(); res.setHeader('x-request-id', id); res.setHeader('cache-control', 'no-store'); if (!quiet) res.on('finish', () => console.log(JSON.stringify({ t: new Date().toISOString(), id, m: req.method, p: req.path, s: res.statusCode, ms: Date.now() - t, u: req.actor?.id }))); next(); });
  app.setGlobalPrefix('api/v1'); SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('DONMELION API').setDescription('API do Company OS. Entre por /auth/login; escritas com cookie exigem o cabeçalho x-donmelion: 1.').setVersion('1').addCookieAuth('dm_sessao').addBearerAuth().build())); app.enableShutdownHooks(); return app;
}
if (require.main === module) createApp().then((a) => a.listen(Number(process.env.API_PORT || 4000), '0.0.0.0')).catch((e) => { console.error(e); process.exit(1); });
