import { listOrders, placeOrder } from './api.js';

listOrders().then(() => placeOrder({ item: 'tea' }));
