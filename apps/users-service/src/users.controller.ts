import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { UsersService } from './users.service';

// Message patterns are this service's public contract (declared again by every caller).
export const USERS_LIST = 'users.list';
export const USERS_FIND = 'users.find';

@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @MessagePattern(USERS_LIST)
  list() {
    return this.users.findAll();
  }

  @MessagePattern(USERS_FIND)
  find(@Payload() data: { id: number }) {
    return this.users.findById(data.id);
  }
}
