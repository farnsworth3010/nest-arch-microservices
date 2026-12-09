import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { OrdersService } from './orders.service';

export const ORDERS_LIST = 'orders.list';
export const ORDERS_CREATE = 'orders.create';

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @MessagePattern(ORDERS_LIST)
  list() {
    return this.orders.findAll();
  }

  @MessagePattern(ORDERS_CREATE)
  create(@Payload() data: { userId: number; item: string }) {
    return this.orders.create(data.userId, data.item);
  }
}
