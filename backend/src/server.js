import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { query, waitForDatabase, withTransaction } from './db.js';
import { initializeDatabase } from './schema.js';
import { CheckoutError, SPICE_LEVELS, normalizeCheckout, priceOrder, validateCheckout } from './checkout.js';
import { assertCancellable, normalizeReason } from './cancellation.js';
import { REFUND_REASONS, assertRefundable, refundAmountCents, refundableUntil } from './refunds.js';
import {
  addressDto,
  assertAddressLimit,
  nextDefaultId,
  parseAddress,
} from './addresses.js';
import { assertSchedulable, minutesUntil, parseScheduledFor } from './scheduling.js';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(cors());
app.use(express.json());

function tokenForUser(userId) {
  return `demo-user-${userId}`;
}

function userIdFromToken(token) {
  const match = /^demo-user-(\d+)$/.exec(token ?? '');
  return match ? Number(match[1]) : null;
}

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
  };
}

function orderDto(row) {
  return {
    id: row.id,
    status: row.status,
    totalCents: row.total_cents,
    breakdown: {
      subtotalCents: row.subtotal_cents,
      deliveryFeeCents: row.delivery_fee_cents,
      discountCents: row.discount_cents,
      tipCents: row.tip_cents,
    },
    delivery: {
      method: row.delivery_method,
      planet: row.planet,
      address: row.delivery_address,
      estimatedMinutes: row.estimated_minutes,
    },
    payment: { method: row.payment_method, tipPercent: row.tip_percent },
    couponCode: row.coupon_code,
    scheduledFor: row.scheduled_for,
    cancelledAt: row.cancelled_at,
    refundedCents: row.refunded_cents,
    refundableUntil: refundableUntil(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

async function requireUser(req, res, next) {
  try {
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
    const userId = userIdFromToken(token);

    if (!userId) {
      return res.status(401).json({ error: 'Missing or invalid demo token' });
    }

    const result = await query('SELECT id, email FROM users WHERE id = $1', [userId]);
    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = result.rows[0];
    return next();
  } catch (error) {
    return next(error);
  }
}

/** The status query parameter of GET /orders. Anything unknown means "no filter". */
function parseStatusFilter(value) {
  const status = String(value ?? '').trim().toLowerCase();
  return ['received', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'].includes(status) ? status : null;
}

/** Loads and locks one of the user's orders, so two requests cannot change it at once. */
async function findOwnOrder(client, orderId, userId) {
  const result = await client.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE', [
    orderId,
    userId,
  ]);
  if (result.rowCount === 0) {
    throw new CheckoutError(404, 'Order not found');
  }
  return result.rows[0];
}

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/auth/signup', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await query(
      'INSERT INTO users (email, password) VALUES ($1, $2) RETURNING id, email',
      [email, password],
    );
    const user = publicUser(result.rows[0]);

    return res.status(201).json({ user, token: tokenForUser(user.id) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Email already exists' });
    }

    return next(error);
  }
});

app.post('/auth/signin', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? '');

    const result = await query(
      'SELECT id, email FROM users WHERE email = $1 AND password = $2',
      [email, password],
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = publicUser(result.rows[0]);
    return res.json({ user, token: tokenForUser(user.id) });
  } catch (error) {
    return next(error);
  }
});

app.get('/menu', async (_req, res, next) => {
  try {
    const result = await query(`
      SELECT id, section, name, description, price_cents, color, image_name
      FROM menu_items
      ORDER BY sort_order ASC, id ASC
    `);

    const sections = [];
    const sectionsByTitle = new Map();

    for (const row of result.rows) {
      if (!sectionsByTitle.has(row.section)) {
        const section = { title: row.section, items: [] };
        sectionsByTitle.set(row.section, section);
        sections.push(section);
      }

      sectionsByTitle.get(row.section).items.push({
        id: row.id,
        name: row.name,
        description: row.description,
        priceCents: row.price_cents,
        color: row.color,
        imageName: row.image_name,
      });
    }

    return res.json({ sections });
  } catch (error) {
    return next(error);
  }
});

app.post('/orders', requireUser, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const items = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return res.status(400).json({ error: 'Order must include at least one item' });
    }

    const checkout = normalizeCheckout(body);
    // A saved address decides both the street and the planet of a delivery.
    if (checkout.addressId !== null) {
      if (!Number.isInteger(checkout.addressId)) {
        throw new CheckoutError(400, 'Invalid address id');
      }
      const saved = await query('SELECT line, planet FROM addresses WHERE id = $1 AND user_id = $2', [
        checkout.addressId,
        req.user.id,
      ]);
      if (saved.rowCount === 0) {
        throw new CheckoutError(422, 'Saved address not found');
      }
      const { line, planet } = saved.rows[0];
      checkout.delivery = { ...checkout.delivery, address: line, planet };
    }
    validateCheckout(checkout);

    let scheduledFor = null;
    if (checkout.scheduledFor !== null) {
      scheduledFor = parseScheduledFor(checkout.scheduledFor);
      assertSchedulable(scheduledFor, checkout.delivery.method);
    }

    const order = await withTransaction(async (client) => {
      const orderItems = [];

      for (const item of items) {
        const menuItemId = Number(item.menuItemId);
        const quantity = Number(item.quantity);
        const spiceLevel = item.spiceLevel ?? null;

        if (!Number.isInteger(menuItemId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
          throw new CheckoutError(400, 'Invalid order item');
        }
        if (spiceLevel !== null && !SPICE_LEVELS.includes(spiceLevel)) {
          throw new CheckoutError(400, `Unknown spice level ${spiceLevel}`);
        }

        const menuResult = await client.query(
          'SELECT id, name, section, price_cents FROM menu_items WHERE id = $1',
          [menuItemId],
        );

        if (menuResult.rowCount === 0) {
          throw new CheckoutError(400, `Menu item ${menuItemId} was not found`);
        }

        const menuItem = menuResult.rows[0];
        if (spiceLevel !== null && menuItem.section === 'DRINKS') {
          throw new CheckoutError(422, `Spice level cannot be set on drinks (${menuItem.name})`);
        }
        orderItems.push({ menuItem, quantity, spiceLevel });
      }

      const price = priceOrder(
        orderItems.map((l) => ({ priceCents: l.menuItem.price_cents, quantity: l.quantity, spiceLevel: l.spiceLevel })),
        checkout,
      );

      const orderResult = await client.query(
        `INSERT INTO orders (
           user_id, status, total_cents, delivery_method, planet, delivery_address, delivery_instructions,
           payment_method, tip_percent, coupon_code, subtotal_cents, delivery_fee_cents, discount_cents,
           tip_cents, estimated_minutes, address_id, scheduled_for
         ) VALUES ($1, 'received', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING *`,
        [
          req.user.id,
          price.totalCents,
          checkout.delivery.method,
          checkout.delivery.planet,
          checkout.delivery.address,
          checkout.delivery.instructions,
          checkout.payment.method,
          Number(checkout.payment.tipPercent),
          checkout.couponCode,
          price.subtotalCents,
          price.deliveryFeeCents,
          price.discountCents,
          price.tipCents,
          scheduledFor ? minutesUntil(scheduledFor) : price.estimatedMinutes,
          checkout.addressId,
          scheduledFor,
        ],
      );
      const createdOrder = orderResult.rows[0];

      for (const item of orderItems) {
        await client.query(
          'INSERT INTO order_items (order_id, menu_item_id, name, price_cents, quantity, spice_level) VALUES ($1, $2, $3, $4, $5, $6)',
          [
            createdOrder.id,
            item.menuItem.id,
            item.menuItem.name,
            item.menuItem.price_cents,
            item.quantity,
            item.spiceLevel,
          ],
        );
      }

      return createdOrder;
    });

    return res.status(201).json({ order: orderDto(order) });
  } catch (error) {
    return next(error);
  }
});

app.get('/orders', requireUser, async (req, res, next) => {
  try {
    const status = req.query.status === undefined ? null : parseStatusFilter(req.query.status);
    const result = await query(
      `SELECT * FROM orders WHERE user_id = $1 ${status ? 'AND status = $2' : ''} ORDER BY created_at DESC`,
      status ? [req.user.id, status] : [req.user.id],
    );

    return res.json({ orders: result.rows.map(orderDto) });
  } catch (error) {
    return next(error);
  }
});

app.get('/orders/:id/status', requireUser, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId)) {
      return res.status(400).json({ error: 'Invalid order id' });
    }

    const result = await query(
      'SELECT id, status, updated_at, delivery_method, estimated_minutes FROM orders WHERE id = $1 AND user_id = $2',
      [orderId, req.user.id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = result.rows[0];
    return res.json({
      order: {
        id: order.id,
        status: order.status,
        deliveryMethod: order.delivery_method,
        estimatedMinutes: order.estimated_minutes,
        updatedAt: order.updated_at,
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/orders/:id/cancel', requireUser, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId)) {
      return res.status(400).json({ error: 'Invalid order id' });
    }
    const reason = normalizeReason(req.body?.reason);

    const order = await withTransaction(async (client) => {
      assertCancellable(await findOwnOrder(client, orderId, req.user.id));
      const result = await client.query(
        `UPDATE orders SET status = 'cancelled', cancelled_at = NOW(), cancel_reason = $2, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [orderId, reason],
      );
      return result.rows[0];
    });

    return res.json({ order: orderDto(order) });
  } catch (error) {
    return next(error);
  }
});

app.post('/orders/:id/refund', requireUser, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId)) {
      return res.status(400).json({ error: 'Invalid order id' });
    }
    const { reason, amountCents: requestedCents = null } = req.body ?? {};
    if (!REFUND_REASONS.includes(reason)) {
      return res.status(400).json({ error: 'A refund reason is required' });
    }
    if (requestedCents !== null && (!Number.isInteger(requestedCents) || requestedCents <= 0)) {
      return res.status(400).json({ error: 'Refund amount must be a positive number of cents' });
    }

    const { order, refund } = await withTransaction(async (client) => {
      const current = await findOwnOrder(client, orderId, req.user.id);
      assertRefundable(current);
      const amountCents = refundAmountCents(current, reason, requestedCents);

      const inserted = await client.query(
        'INSERT INTO refunds (order_id, amount_cents, reason) VALUES ($1, $2, $3) RETURNING *',
        [orderId, amountCents, reason],
      );
      const updated = await client.query(
        'UPDATE orders SET refunded_cents = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
        [orderId, amountCents],
      );
      return { order: updated.rows[0], refund: inserted.rows[0] };
    });

    return res.status(201).json({
      refund: {
        id: refund.id,
        orderId: refund.order_id,
        amountCents: refund.amount_cents,
        reason: refund.reason,
        createdAt: refund.created_at,
      },
      order: orderDto(order),
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/addresses', requireUser, async (req, res, next) => {
  try {
    const result = await query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, id ASC',
      [req.user.id],
    );
    return res.json({ addresses: result.rows.map(addressDto) });
  } catch (error) {
    return next(error);
  }
});

app.post('/addresses', requireUser, async (req, res, next) => {
  try {
    const address = parseAddress(req.body ?? {});

    const row = await withTransaction(async (client) => {
      const saved = await client.query('SELECT COUNT(*)::int AS count FROM addresses WHERE user_id = $1', [
        req.user.id,
      ]);
      const { count } = saved.rows[0];
      assertAddressLimit(count);

      // The first address is always the default one.
      const isDefault = address.isDefault || count === 0;
      if (isDefault) {
        await client.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [req.user.id]);
      }
      const result = await client.query(
        'INSERT INTO addresses (user_id, label, line, planet, is_default) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [req.user.id, address.label, address.line, address.planet, isDefault],
      );
      return result.rows[0];
    });

    return res.status(201).json({ address: addressDto(row) });
  } catch (error) {
    return next(error);
  }
});

app.delete('/addresses/:id', requireUser, async (req, res, next) => {
  try {
    const addressId = Number(req.params.id);

    await withTransaction(async (client) => {
      const saved = await client.query('SELECT * FROM addresses WHERE user_id = $1', [req.user.id]);
      const removed = saved.rows.find((row) => row.id === addressId);
      if (!removed) {
        throw new CheckoutError(404, 'Address not found');
      }
      await client.query('DELETE FROM addresses WHERE id = $1', [addressId]);
      const defaultId = nextDefaultId(saved.rows, removed);
      if (defaultId !== null) {
        await client.query('UPDATE addresses SET is_default = TRUE WHERE id = $1', [defaultId]);
      }
    });

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  const statusCode = error.statusCode ?? 500;
  const message = statusCode === 500 ? 'Internal server error' : error.message;

  if (statusCode === 500) {
    console.error(error);
  }

  res.status(statusCode).json({ error: message });
});

await waitForDatabase();
await initializeDatabase();

app.listen(port, '0.0.0.0', () => {
  console.log(`Milliways demo API listening on port ${port}`);
});
