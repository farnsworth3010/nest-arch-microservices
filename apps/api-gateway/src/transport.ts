import { ClientOptions, Transport } from '@nestjs/microservices';

export const mode = process.argv[2] === 'broker' ? 'broker' : 'tcp';

const mqtt: ClientOptions = { transport: Transport.MQTT, options: { url: 'mqtt://localhost:1883' } };

// The gateway has to know where each backend lives (TCP) or just the broker (MQTT).
export const usersClient: ClientOptions =
  mode === 'broker' ? mqtt : { transport: Transport.TCP, options: { host: '127.0.0.1', port: 4001 } };
export const ordersClient: ClientOptions =
  mode === 'broker' ? mqtt : { transport: Transport.TCP, options: { host: '127.0.0.1', port: 4002 } };
