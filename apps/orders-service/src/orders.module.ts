import { Module } from '@nestjs/common';
import { ClientProviderOptions, ClientsModule, Transport } from '@nestjs/microservices';
import { mode, NOTIFICATIONS_TCP, USERS_TCP } from './transport';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

const mqtt = { transport: Transport.MQTT, options: { url: 'mqtt://localhost:1883' } } as const;

// TCP: one client per peer, so orders must know where users AND notifications live.
// Broker: one client to the broker; orders knows no peer addresses and nothing about notifications.
const clients: ClientProviderOptions[] =
  mode === 'broker'
    ? [{ name: 'USERS', ...mqtt }, { name: 'BROKER', ...mqtt }]
    : [
        { name: 'USERS', transport: Transport.TCP, options: USERS_TCP },
        { name: 'NOTIFICATIONS', transport: Transport.TCP, options: NOTIFICATIONS_TCP },
      ];

@Module({
  imports: [ClientsModule.register(clients)],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
