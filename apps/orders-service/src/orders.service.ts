import { Inject, Injectable, Optional } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

// Contracts of the other services, declared here again: no shared code between services.
const USERS_FIND = 'users.find';
const NOTIFY_ORDER = 'notify.order';
const ORDER_CREATED = 'order.created';

@Injectable()
export class OrdersService {
  // In-memory data owned by this service only.
  private readonly orders: { id: number; userId: number; item: string }[] = [];

  constructor(
    @Inject('USERS') private readonly users: ClientProxy,
    @Optional() @Inject('NOTIFICATIONS') private readonly notifications?: ClientProxy,
    @Optional() @Inject('BROKER') private readonly broker?: ClientProxy,
  ) {}

  findAll() {
    return this.orders;
  }

  async create(userId: number, item: string) {
    // Request-response over the network: the user lives in another service.
    const user = await firstValueFrom(this.users.send(USERS_FIND, { id: userId }));
    if (!user) throw new RpcException({ status: 404, message: `User ${userId} not found` });

    const order = { id: this.orders.length + 1, userId, item };
    this.orders.push(order);

    const payload = { orderId: order.id, userId, userName: user.name, item };
    if (this.notifications) {
      // TCP variant: direct call. If notifications is down this throws, even though the order is saved.
      await firstValueFrom(this.notifications.send(NOTIFY_ORDER, payload));
    } else {
      // Broker variant: fire-and-forget event; orders does not know who (if anyone) listens.
      this.broker!.emit(ORDER_CREATED, payload);
    }

    return order;
  }
}
