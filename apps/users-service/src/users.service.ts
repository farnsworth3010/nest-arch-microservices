import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersService {
  // In-memory data owned by this service only; no other service can read it directly.
  private readonly users = [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
  ];

  findAll() {
    return this.users;
  }

  findById(id: number) {
    return this.users.find((u) => u.id === id) ?? null;
  }
}
