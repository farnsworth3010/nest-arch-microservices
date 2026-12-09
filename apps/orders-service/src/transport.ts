import { MicroserviceOptions, Transport } from '@nestjs/microservices';

export const mode = process.argv[2] === 'broker' ? 'broker' : 'tcp';
export const TCP_PORT = 4002;

// Same service code, different wire: only this options object changes between the variants.
export const serverOptions: MicroserviceOptions =
  mode === 'broker'
    ? { transport: Transport.MQTT, options: { url: 'mqtt://localhost:1883' } }
    : { transport: Transport.TCP, options: { host: '127.0.0.1', port: TCP_PORT } };

// What orders-service needs to call the others (these are the only things it knows about them).
export const USERS_TCP = { host: '127.0.0.1', port: 4001 };
export const NOTIFICATIONS_TCP = { host: '127.0.0.1', port: 4003 };
