# Order and task relationship

- A client can have many orders.
- An order can have many tasks.
- New client tasks require a valid order that belongs to the authenticated client.
- The Add Task popup uses a searchable order selector showing reference and title.
- Cancelled orders cannot receive new tasks.
- Historical tasks already stored with an order remain unchanged.
- Completing every current task does not automatically close the order.
