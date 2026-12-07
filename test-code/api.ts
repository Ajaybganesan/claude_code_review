/**
 * API endpoints handler
 */

// Deep nesting - hard to read
export function handleRequest(req: any) {
  if (req.method === "GET") {
    if (req.path === "/users") {
      if (req.authenticated) {
        if (req.role === "admin") {
          return getAllUsers();
        } else {
          return getUserProfile(req.userId);
        }
      } else {
        return { error: "Not authenticated" };
      }
    } else if (req.path === "/products") {
      if (req.cached) {
        return getCachedProducts();
      } else {
        return fetchProducts();
      }
    }
  }
}

// Duplicate code
export function getUserById(id: string) {
  const response = fetch(`/api/users/${id}`);
  return JSON.parse(response);
}

export function getProductById(id: string) {
  const response = fetch(`/api/products/${id}`);
  return JSON.parse(response);
}

export function getOrderById(id: string) {
  const response = fetch(`/api/orders/${id}`);
  return JSON.parse(response);
}

// Magic numbers
export function calculatePrice(basePrice: number, quantity: number) {
  const tax = basePrice * 0.08;
  const shipping = quantity > 10 ? 0 : 5.99;
  const discount = basePrice > 100 ? 0.1 : 0;
  return basePrice * quantity + tax + shipping - (basePrice * quantity * discount);
}

// Mixed concerns
export class OrderService {
  private orders: any[] = [];

  createOrder(order: any) {
    // Validation
    if (!order.items || order.items.length === 0) {
      throw new Error("Order must have items");
    }

    // Create
    const newOrder = {
      id: Math.random(),
      ...order,
      createdAt: new Date()
    };
    this.orders.push(newOrder);

    // Send notification
    this.sendOrderConfirmation(order.email, newOrder);

    // Log
    console.log("Order created:", newOrder);

    // Update inventory
    this.updateInventory(order.items);

    return newOrder;
  }

  private sendOrderConfirmation(email: string, order: any) {
    console.log(`Email sent to ${email}`);
  }

  private updateInventory(items: any[]) {
    console.log("Inventory updated");
  }

  getOrder(id: string) {
    return this.orders.find(o => o.id === id);
  }
}

// No type safety
export function processPayment(amount: any, method: any) {
  if (method == "card") { // Using == instead of ===
    return chargeCard(amount);
  } else if (method == "paypal") {
    return chargePayPal(amount);
  }
  return null;
}

// Long parameter list
export function sendNotification(
  userId: string,
  message: string,
  priority: string,
  channels: string[],
  language: string,
  template: string,
  retries: number,
  timeout: number
) {
  console.log(`Sending to user ${userId}`);
}

function getAllUsers() {
  return [];
}

function getUserProfile(userId: string) {
  return {};
}

function getCachedProducts() {
  return [];
}

function fetchProducts() {
  return [];
}

function chargeCard(amount: number) {
  return { success: true };
}

function chargePayPal(amount: number) {
  return { success: true };
}
