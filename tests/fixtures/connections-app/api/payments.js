import Stripe from 'stripe';

export async function charge(order) {
  const r = await fetch('https://api.stripe.com/v1/charges', { method: 'POST', body: JSON.stringify(order) });
  return r.json();
}
export const stripe = Stripe;
