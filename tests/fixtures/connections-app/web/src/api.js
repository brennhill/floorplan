export const listOrders = () => fetch('/api/orders').then((r) => r.json());
export const placeOrder = (order) => fetch('/api/orders', { method: 'POST', body: JSON.stringify(order) });
