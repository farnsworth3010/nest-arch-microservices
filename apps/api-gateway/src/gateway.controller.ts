import {
  Body,
  Controller,
  Get,
  GatewayTimeoutException,
  Inject,
  NotFoundException,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { catchError, Observable, throwError, timeout, TimeoutError } from 'rxjs';

// Contracts of the backend services, declared again here (not imported from them).
const USERS_LIST = 'users.list';
const ORDERS_LIST = 'orders.list';
const ORDERS_CREATE = 'orders.create';

// Translate failures of the network call into HTTP answers: the gateway owns the public API.
function call<T>(source: Observable<T>) {
  return source.pipe(
    timeout(3000),
    catchError((err) => {
      if (err instanceof TimeoutError) return throwError(() => new GatewayTimeoutException());
      if (err?.status === 404) return throwError(() => new NotFoundException(err.message));
      return throwError(() => new ServiceUnavailableException(err?.message ?? 'Service unavailable'));
    }),
  );
}

@Controller()
export class GatewayController {
  constructor(
    @Inject('USERS') private readonly users: ClientProxy,
    @Inject('ORDERS') private readonly orders: ClientProxy,
  ) {}

  @Get('users')
  listUsers() {
    return call(this.users.send(USERS_LIST, {}));
  }

  @Get('orders')
  listOrders() {
    return call(this.orders.send(ORDERS_LIST, {}));
  }

  @Post('orders')
  createOrder(@Body() body: { userId: number; item: string }) {
    return call(this.orders.send(ORDERS_CREATE, { userId: Number(body.userId), item: body.item }));
  }
}
