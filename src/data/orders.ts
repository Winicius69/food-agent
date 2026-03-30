export type OrderStage = "new" | "preparing" | "delivery" | "completed";
export type OrderFulfillment = "Delivery" | "Pickup";

export const orderStageLabels: Record<OrderStage, string> = {
  new: "Nova Ordem",
  preparing: "Preparando",
  delivery: "Em rota de entrega",
  completed: "Concluído",
};

export const nextStageByStage: Partial<Record<OrderStage, OrderStage>> = {
  new: "preparing",
  preparing: "delivery",
  delivery: "completed",
};

export const advanceActionLabelByStage: Partial<Record<OrderStage, string>> = {
  new: "Preparar",
  preparing: "Enviar",
  delivery: "Concluir",
};

export type Order = {
  id: string;
  customerName: string;
  items: string[];
  fulfillment: OrderFulfillment;
  address: string;
  paymentMethod: string;
  orderDate: string;
  orderTime: string;
  orderValue: string;
  stage: OrderStage;
};

type MockOrderTemplate = Omit<Order, "id" | "stage">;

export const boardColumns: Array<{ key: OrderStage; title: string }> = [
  { key: "new", title: orderStageLabels.new },
  { key: "preparing", title: orderStageLabels.preparing },
  { key: "delivery", title: orderStageLabels.delivery },
  { key: "completed", title: orderStageLabels.completed },
];

export const orders: Order[] = [
  {
    id: "FA-201",
    customerName: "Sophia Bennett",
    items: ["Truffle Burger", "Sweet Potato Fries", "Sparkling Water"],
    fulfillment: "Delivery",
    address: "128 Market Street, Apt 4B",
    paymentMethod: "Cartão de crédito",
    orderDate: "2026-03-16",
    orderTime: "18:12",
    orderValue: "38,90",
    stage: "new",
  },
  {
    id: "FA-202",
    customerName: "Noah Ramirez",
    items: ["Salmon Poke Bowl", "Miso Soup"],
    fulfillment: "Pickup",
    address: "Retirada no balcão frontal",
    paymentMethod: "Pix",
    orderDate: "2026-03-16",
    orderTime: "18:18",
    orderValue: "29,50",
    stage: "new",
  },
  {
    id: "FA-203",
    customerName: "Emma Collins",
    items: ["Margherita Pizza", "Caesar Salad"],
    fulfillment: "Delivery",
    address: "55 Pine Avenue",
    paymentMethod: "Dinheiro",
    orderDate: "2026-03-15",
    orderTime: "17:58",
    orderValue: "54,00",
    stage: "preparing",
  },
  {
    id: "FA-204",
    customerName: "Liam Foster",
    items: ["Chicken Tikka Wrap", "Mango Lassi"],
    fulfillment: "Pickup",
    address: "Retirada na entrada lateral",
    paymentMethod: "Cartão de débito",
    orderDate: "2026-03-15",
    orderTime: "18:01",
    orderValue: "31,20",
    stage: "preparing",
  },
  {
    id: "FA-205",
    customerName: "Ava Jenkins",
    items: ["Family Sushi Set", "Edamame", "Green Tea"],
    fulfillment: "Delivery",
    address: "902 Cedar Lane",
    paymentMethod: "Cartão de crédito",
    orderDate: "2026-03-14",
    orderTime: "17:42",
    orderValue: "86,40",
    stage: "delivery",
  },
  {
    id: "FA-206",
    customerName: "Ethan Parker",
    items: ["BBQ Ribs", "Cornbread", "Coleslaw"],
    fulfillment: "Delivery",
    address: "17 Westfield Drive",
    paymentMethod: "Pix",
    orderDate: "2026-03-14",
    orderTime: "17:35",
    orderValue: "72,90",
    stage: "delivery",
  },
  {
    id: "FA-207",
    customerName: "Mia Turner",
    items: ["Veggie Pasta", "Garlic Bread"],
    fulfillment: "Pickup",
    address: "Retirada na loja",
    paymentMethod: "Cartão de crédito",
    orderDate: "2026-03-13",
    orderTime: "17:14",
    orderValue: "33,00",
    stage: "completed",
  },
  {
    id: "FA-208",
    customerName: "James Lee",
    items: ["Chicken Ramen", "Gyoza", "Iced Tea"],
    fulfillment: "Delivery",
    address: "304 Willow Court",
    paymentMethod: "Dinheiro",
    orderDate: "2026-03-13",
    orderTime: "16:56",
    orderValue: "47,80",
    stage: "completed",
  },
];

export function normalizeOrderFulfillment(value: string | null | undefined): OrderFulfillment {
  if (value === "Pickup" || value === "Retirada") {
    return "Pickup";
  }

  return "Delivery";
}

export function getOrderFulfillmentLabel(
  value: string | null | undefined,
): "Entrega" | "Retirada" {
  return normalizeOrderFulfillment(value) === "Delivery" ? "Entrega" : "Retirada";
}

const mockOrderTemplates: MockOrderTemplate[] = [
  {
    customerName: "Olivia Carter",
    items: ["Crispy Chicken Sandwich", "Parmesan Fries"],
    fulfillment: "Delivery",
    address: "71 Riverfront Blvd",
    paymentMethod: "Cartão de crédito",
    orderDate: "2026-03-16",
    orderTime: "18:26",
    orderValue: "42,50",
  },
  {
    customerName: "Benjamin Hayes",
    items: ["Steak Burrito", "Churros", "Lime Soda"],
    fulfillment: "Pickup",
    address: "Retirada no balcão frontal",
    paymentMethod: "Pix",
    orderDate: "2026-03-16",
    orderTime: "18:29",
    orderValue: "34,90",
  },
  {
    customerName: "Charlotte Reed",
    items: ["Avocado Toast", "Iced Latte"],
    fulfillment: "Delivery",
    address: "14 Maple Crescent",
    paymentMethod: "Cartão de débito",
    orderDate: "2026-03-16",
    orderTime: "18:33",
    orderValue: "27,40",
  },
  {
    customerName: "Lucas Brooks",
    items: ["Spicy Tuna Roll", "Seaweed Salad"],
    fulfillment: "Delivery",
    address: "223 Harbor Street",
    paymentMethod: "Pix",
    orderDate: "2026-03-16",
    orderTime: "18:36",
    orderValue: "46,70",
  },
];

export function createMockOrder(orderIndex: number, existingOrders: Order[]): Order {
  const template = mockOrderTemplates[orderIndex % mockOrderTemplates.length];
  const nextNumericId =
    existingOrders.reduce((maxId, order) => {
      const numericId = Number.parseInt(order.id.replace("FA-", ""), 10);
      return Number.isNaN(numericId) ? maxId : Math.max(maxId, numericId);
    }, 200) + 1;

  return {
    ...template,
    id: `FA-${nextNumericId}`,
    stage: "new",
  };
}
