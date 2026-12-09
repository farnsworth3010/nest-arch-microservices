import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions } from '@nestjs/microservices';
import { AppModule } from './app.module';
import { mode, serverOptions, TCP_PORT } from './transport';

async function bootstrap() {
  // No HTTP here: a microservice only listens for messages.
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, serverOptions);
  await app.listen();
  console.log(`notifications-service is up (${mode === 'broker' ? 'MQTT' : `TCP :${TCP_PORT}`})`);
}
bootstrap();
