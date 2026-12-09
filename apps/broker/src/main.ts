import { createServer } from 'node:net';
import { Aedes } from 'aedes';

// A tiny MQTT broker: the shared infrastructure that services talk through in the broker variant.
const aedes = await Aedes.createBroker();
const server = createServer(aedes.handle);

server.listen(1883, () => console.log('MQTT broker is listening on mqtt://localhost:1883'));
