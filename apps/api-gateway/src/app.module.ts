import { Module } from '@nestjs/common';
import { ClientsModule } from '@nestjs/microservices';
import { GatewayController } from './gateway.controller';
import { ordersClient, usersClient } from './transport';

@Module({
  imports: [
    ClientsModule.register([
      { name: 'USERS', ...usersClient },
      { name: 'ORDERS', ...ordersClient },
    ]),
  ],
  controllers: [GatewayController],
})
export class AppModule {}
