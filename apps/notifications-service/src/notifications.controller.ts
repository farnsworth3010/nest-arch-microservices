import { Controller } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';

// Contracts declared on this side; orders-service keeps its own copy of the strings.
export const NOTIFY_ORDER = 'notify.order'; // TCP: a command sent directly to this service
export const ORDER_CREATED = 'order.created'; // broker: an event this service subscribes to

interface OrderCreatedEvent {
  orderId: number;
  userName: string;
  item: string;
}

@Controller()
export class NotificationsController {
  // TCP variant: orders-service calls us and waits for the answer.
  @MessagePattern(NOTIFY_ORDER)
  onCommand(@Payload() order: OrderCreatedEvent) {
    this.notify(order);
    return { delivered: true };
  }

  // Broker variant: orders-service only announces a fact; we choose to react to it.
  @EventPattern(ORDER_CREATED)
  onEvent(@Payload() order: OrderCreatedEvent) {
    this.notify(order);
  }

  private notify(order: OrderCreatedEvent) {
    console.log(`[notification stub] ${order.userName}: order #${order.orderId} "${order.item}" created`);
  }
}
