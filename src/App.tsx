import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { KanbanBoard } from "./components/KanbanBoard";
import {
  advanceActionLabelByStage,
  getOrderFulfillmentLabel,
  nextStageByStage,
  normalizeOrderFulfillment,
  orderStageLabels,
  orders as initialOrders,
  type Order,
} from "./data/orders";
import { Sidebar } from "./components/Sidebar";

const ORDERS_STORAGE_KEY = "food-agent-orders";
const THEME_STORAGE_KEY = "food-agent-theme";
type View = "dashboard" | "orders";
type OrderStatusFilter = "all" | "new" | "preparing" | "delivery" | "completed";

const statusPriority = {
  new: 0,
  preparing: 1,
  delivery: 2,
  completed: 3,
} as const;

function parseOrderValue(value: string): number {
  const cleanedValue = value.replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  const hasComma = cleanedValue.includes(",");
  const hasDot = cleanedValue.includes(".");
  let normalizedValue = cleanedValue;

  if (hasComma && hasDot) {
    const lastCommaIndex = cleanedValue.lastIndexOf(",");
    const lastDotIndex = cleanedValue.lastIndexOf(".");
    const decimalSeparator = lastCommaIndex > lastDotIndex ? "," : ".";
    const thousandSeparator = decimalSeparator === "," ? "." : ",";

    normalizedValue = cleanedValue
      .split(thousandSeparator)
      .join("")
      .replace(decimalSeparator, ".");
  } else if (hasComma) {
    normalizedValue = cleanedValue.replace(",", ".");
  }

  const parsedValue = Number.parseFloat(normalizedValue);

  return Number.isNaN(parsedValue) ? 0 : parsedValue;
}

function normalizeOrderValue(value: string): string {
  const parsedValue = parseOrderValue(value);

  if (parsedValue <= 0) {
    return "";
  }

  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(parsedValue);
}

function parseOrderItems(items: string): string[] {
  return items
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentTime(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

function getStoredTheme(): "light" | "dark" {
  if (typeof window === "undefined") {
    return "light";
  }

  const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  return storedTheme === "dark" ? "dark" : "light";
}

type OrderFormValues = {
  customerName: string;
  items: string;
  fulfillment: "Entrega" | "Retirada";
  address: string;
  paymentMethod: "Pix" | "Dinheiro" | "Cartão de crédito" | "Cartão de débito";
  orderDate: string;
  orderTime: string;
  orderValue: string;
};

type OrderFormErrors = Partial<Record<keyof OrderFormValues, string>>;

const initialFormValues: OrderFormValues = {
  customerName: "",
  items: "",
  fulfillment: "Entrega",
  address: "",
  paymentMethod: "Pix",
  orderDate: getTodayDate(),
  orderTime: getCurrentTime(),
  orderValue: "",
};

const initialFormErrors: OrderFormErrors = {};

function getFormValuesFromOrder(order: Order): OrderFormValues {
  return {
    customerName: order.customerName,
    items: order.items.join(", "),
    fulfillment: getOrderFulfillmentLabel(order.fulfillment),
    address: order.address,
    paymentMethod:
      order.paymentMethod === "Pix" ||
      order.paymentMethod === "Dinheiro" ||
      order.paymentMethod === "Cartão de crédito" ||
      order.paymentMethod === "Cartão de débito"
        ? order.paymentMethod
        : "Pix",
    orderDate: order.orderDate,
    orderTime: order.orderTime,
    orderValue: order.orderValue,
  };
}

function sanitizeOrders(rawOrders: Order[]): Order[] {
  return rawOrders.map((order) => ({
    ...order,
    fulfillment: normalizeOrderFulfillment(order.fulfillment),
    orderDate:
      typeof order.orderDate === "string" && order.orderDate.trim()
        ? order.orderDate
        : new Date().toISOString().slice(0, 10),
    orderValue:
      typeof order.orderValue === "string" && normalizeOrderValue(order.orderValue)
        ? normalizeOrderValue(order.orderValue)
        : "0,00",
  }));
}

function validateOrderForm(values: OrderFormValues): OrderFormErrors {
  const errors: OrderFormErrors = {};

  if (!values.customerName.trim()) {
    errors.customerName = "Informe o nome do cliente.";
  }

  if (!values.items.trim()) {
    errors.items = "Informe os itens do pedido.";
  }

  if (!values.paymentMethod.trim()) {
    errors.paymentMethod = "Selecione o método de pagamento.";
  }

  if (!values.orderTime.trim()) {
    errors.orderTime = "Informe o horário do pedido.";
  }

  if (!values.orderValue.trim()) {
    errors.orderValue = "Informe o valor do pedido.";
  }

  if (values.fulfillment === "Entrega" && !values.address.trim()) {
    errors.address = "Informe o endereço para entrega.";
  }

  return errors;
}

function App() {
  const itemsFieldRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingItemsCursorPositionRef = useRef<number | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => getStoredTheme());
  const [orders, setOrders] = useState<Order[]>(() => {
    if (typeof window === "undefined") {
      return initialOrders;
    }

    const savedOrders = window.localStorage.getItem(ORDERS_STORAGE_KEY);

    if (!savedOrders) {
      return initialOrders;
    }

    try {
      const parsedOrders = JSON.parse(savedOrders) as Order[];
      return Array.isArray(parsedOrders) ? sanitizeOrders(parsedOrders) : initialOrders;
    } catch {
      return initialOrders;
    }
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formValues, setFormValues] = useState<OrderFormValues>(initialFormValues);
  const [formErrors, setFormErrors] = useState<OrderFormErrors>(initialFormErrors);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [ordersSearch, setOrdersSearch] = useState("");
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<OrderStatusFilter>("all");

  useEffect(() => {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [isModalOpen]);

  useEffect(() => {
    if (pendingItemsCursorPositionRef.current === null) {
      return;
    }

    const nextCursorPosition = pendingItemsCursorPositionRef.current;
    pendingItemsCursorPositionRef.current = null;

    requestAnimationFrame(() => {
      if (!itemsFieldRef.current) {
        return;
      }

      itemsFieldRef.current.focus();
      itemsFieldRef.current.setSelectionRange(nextCursorPosition, nextCursorPosition);
    });
  }, [formValues.items]);

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.customerName.toLowerCase().includes(ordersSearch.toLowerCase()) ||
      order.id.toLowerCase().includes(ordersSearch.toLowerCase());

    const matchesStatus =
      ordersStatusFilter === "all" || order.stage === ordersStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const sortedFilteredOrders = filteredOrders
    .map((order) => ({
      order,
      originalIndex: orders.findIndex((currentOrder) => currentOrder.id === order.id),
    }))
    .sort((left, right) => {
      const priorityDifference =
        statusPriority[left.order.stage] - statusPriority[right.order.stage];

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      return left.originalIndex - right.originalIndex;
    })
    .map(({ order }) => order);

  const filteredSummary = {
    count: sortedFilteredOrders.length,
    total: sortedFilteredOrders.reduce(
      (sum, order) => sum + parseOrderValue(order.orderValue),
      0,
    ),
    averageTicket:
      sortedFilteredOrders.length > 0
        ? sortedFilteredOrders.reduce(
            (sum, order) => sum + parseOrderValue(order.orderValue),
            0,
          ) / sortedFilteredOrders.length
        : 0,
  };

  const topSellingItems = Object.values(
    orders.reduce<
      Record<
        string,
        {
          name: string;
          quantity: number;
        }
      >
    >((accumulator, order) => {
      order.items
        .map((item) => item.trim().replace(/\s+/g, " ").toLowerCase())
        .filter(Boolean)
        .forEach((item) => {
          const currentEntry = accumulator[item] ?? {
            name: item,
            quantity: 0,
          };

          accumulator[item] = {
            name: item,
            quantity: currentEntry.quantity + 1,
          };
        });

      return accumulator;
    }, {}),
  )
    .sort((left, right) => right.quantity - left.quantity)
    .slice(0, 5);

  const itemSuggestions = topSellingItems.filter((item) => item.quantity > 1).slice(0, 5);

  const topOrderHours = Object.values(
    orders.reduce<
      Record<
        string,
        {
          hour: string;
          quantity: number;
        }
      >
    >((accumulator, order) => {
      const hour = order.orderTime.split(":")[0]?.trim();

      if (!hour) {
        return accumulator;
      }

      const normalizedHour = `${hour.padStart(2, "0")}h`;
      const currentEntry = accumulator[normalizedHour] ?? {
        hour: normalizedHour,
        quantity: 0,
      };

      accumulator[normalizedHour] = {
        hour: normalizedHour,
        quantity: currentEntry.quantity + 1,
      };

      return accumulator;
    }, {}),
  )
    .sort((left, right) => right.quantity - left.quantity)
    .slice(0, 5);

  const peakOrderHour = topOrderHours[0] ?? null;

  const topOrderDays = Object.values(
    orders.reduce<
      Record<
        string,
        {
          date: string;
          quantity: number;
        }
      >
    >((accumulator, order) => {
      const date = order.orderDate?.trim();

      if (!date) {
        return accumulator;
      }

      const currentEntry = accumulator[date] ?? {
        date,
        quantity: 0,
      };

      accumulator[date] = {
        date,
        quantity: currentEntry.quantity + 1,
      };

      return accumulator;
    }, {}),
  )
    .sort((left, right) => right.quantity - left.quantity)
    .slice(0, 5);

  const ordersByStatus = Object.entries(
    orders.reduce<Record<string, number>>((accumulator, order) => {
      accumulator[order.stage] = (accumulator[order.stage] ?? 0) + 1;
      return accumulator;
    }, {}),
  )
    .map(([stage, quantity]) => ({
      stage,
      label: orderStageLabels[stage as keyof typeof orderStageLabels],
      quantity,
    }))
    .sort((left, right) => right.quantity - left.quantity);

  const activeOrdersByStatus = Object.entries(
    orders
      .filter((order) => order.stage !== "completed")
      .reduce<Record<string, number>>((accumulator, order) => {
        accumulator[order.stage] = (accumulator[order.stage] ?? 0) + 1;
        return accumulator;
      }, {}),
  )
    .map(([stage, quantity]) => ({
      stage,
      label: orderStageLabels[stage as keyof typeof orderStageLabels],
      quantity,
    }))
    .sort((left, right) => right.quantity - left.quantity);

  const busiestActiveStatus = activeOrdersByStatus[0] ?? null;

  const orderMetrics = {
    active: orders.filter((order) => order.stage !== "completed").length,
    completed: orders.filter((order) => order.stage === "completed").length,
  };

  const revenueMetrics = {
    total: orders.reduce((sum, order) => sum + parseOrderValue(order.orderValue), 0),
    completed: orders
      .filter((order) => order.stage === "completed")
      .reduce((sum, order) => sum + parseOrderValue(order.orderValue), 0),
    averageTicket:
      orders.length > 0
        ? orders.reduce((sum, order) => sum + parseOrderValue(order.orderValue), 0) /
          orders.length
        : 0,
  };

  function handleOpenModal() {
    setEditingOrderId(null);
    setFormValues({
      ...initialFormValues,
      orderDate: getTodayDate(),
      orderTime: getCurrentTime(),
    });
    setFormErrors(initialFormErrors);
    setIsModalOpen(true);
  }

  function handleEditOrder(orderId: string) {
    const order = orders.find((item) => item.id === orderId);

    if (!order) {
      return;
    }

    setEditingOrderId(orderId);
    setFormValues(getFormValuesFromOrder(order));
    setFormErrors(initialFormErrors);
    setIsModalOpen(true);
  }

  function handleAdvanceOrder(orderId: string) {
    setOrders((currentOrders) =>
      currentOrders.map((order) => {
        if (order.id !== orderId) {
          return order;
        }

        const nextStage = nextStageByStage[order.stage as keyof typeof nextStageByStage];

        return nextStage ? { ...order, stage: nextStage } : order;
      }),
    );
  }

  function handleCloseModal() {
    setIsModalOpen(false);
    setEditingOrderId(null);
    setFormValues(initialFormValues);
    setFormErrors(initialFormErrors);
  }

  function handleFieldChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target;
    setFormValues((currentValues) => {
      const nextValues = {
        ...currentValues,
        [name]: value,
      };

      setFormErrors(validateOrderForm(nextValues));

      return nextValues;
    });
  }

  function handleAddSuggestedItem(itemName: string) {
    setFormValues((currentValues) => {
      const cursorPosition = itemsFieldRef.current?.selectionStart ?? currentValues.items.length;
      const previousCommaIndex = currentValues.items.lastIndexOf(
        ",",
        Math.max(0, cursorPosition - 1),
      );
      const nextCommaIndex = currentValues.items.indexOf(",", cursorPosition);
      const segmentStart = previousCommaIndex + 1;
      const beforeItems = parseOrderItems(currentValues.items.slice(0, segmentStart));
      const afterItems = parseOrderItems(
        nextCommaIndex === -1 ? "" : currentValues.items.slice(nextCommaIndex + 1),
      );

      const nextItems = [...beforeItems, itemName, ...afterItems];
      const insertedItemIndex = nextItems.indexOf(itemName);
      const nextValues = {
        ...currentValues,
        items: nextItems.join(", "),
      };

      pendingItemsCursorPositionRef.current =
        insertedItemIndex >= 0
          ? nextItems.slice(0, insertedItemIndex + 1).join(", ").length
          : nextValues.items.length;

      setFormErrors(validateOrderForm(nextValues));

      return nextValues;
    });
  }

  function createOrderFromForm(existingOrders: Order[]): Order {
    const nextNumericId =
      existingOrders.reduce((maxId, order) => {
        const numericId = Number.parseInt(order.id.replace("FA-", ""), 10);
        return Number.isNaN(numericId) ? maxId : Math.max(maxId, numericId);
      }, 200) + 1;

    const createdOrderDate = getTodayDate();
    const createdOrderTime = getCurrentTime();

    return {
      id: `FA-${nextNumericId}`,
      customerName: formValues.customerName.trim(),
      items: parseOrderItems(formValues.items),
      fulfillment: formValues.fulfillment === "Entrega" ? "Delivery" : "Pickup",
      address: formValues.address.trim(),
      paymentMethod: formValues.paymentMethod,
      orderDate: createdOrderDate,
      orderTime: createdOrderTime,
      orderValue: normalizeOrderValue(formValues.orderValue),
      stage: "new",
    };
  }

  function handleCreateOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateOrderForm(formValues);

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setOrders((currentOrders) => {
      if (editingOrderId) {
        return currentOrders.map((order) =>
          order.id === editingOrderId
            ? {
                ...order,
                customerName: formValues.customerName.trim(),
                items: parseOrderItems(formValues.items),
                fulfillment: formValues.fulfillment === "Entrega" ? "Delivery" : "Pickup",
                address: formValues.address.trim(),
                paymentMethod: formValues.paymentMethod,
                orderDate: formValues.orderDate,
                orderTime: formValues.orderTime.trim(),
                orderValue: normalizeOrderValue(formValues.orderValue),
              }
            : order,
        );
      }

      return [createOrderFromForm(currentOrders), ...currentOrders];
    });
    handleCloseModal();
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        activeOrdersCount={orderMetrics.active}
      />

      <main className="main-content">
        <div className="theme-toggle-bar">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((currentTheme) => (currentTheme === "light" ? "dark" : "light"))}
            aria-label={theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"}
          >
            {theme === "light" ? "Modo escuro" : "Modo claro"}
          </button>
        </div>

        {activeView === "dashboard" ? (
          <>
            <section className="hero">
              <div>
                <div className="hero__top">
                  <p className="eyebrow">Painel Operacional</p>
                  <button type="button" className="hero__action" onClick={handleOpenModal}>
                    Nova Ordem
                  </button>
                </div>
                <h2>Pedidos do restaurante em um só lugar</h2>
                <p className="hero__text">
                  Acompanhe novos pedidos, preparo, entregas e pedidos concluídos
                  em um único painel operacional.
                </p>
              </div>

              <div className="dashboard-metrics" aria-label="Métricas do painel">
                <article className="metric-card metric-card--primary">
                  <span>Pedidos ativos</span>
                  <strong>{orderMetrics.active}</strong>
                </article>
                <article className="metric-card">
                  <span>Concluídos</span>
                  <strong>{orderMetrics.completed}</strong>
                </article>
                <article className="metric-card metric-card--finance">
                  <span>Faturamento total</span>
                  <strong>{formatCurrencyBRL(revenueMetrics.total)}</strong>
                </article>
                <article className="metric-card metric-card--finance">
                  <span>Faturamento concluído</span>
                  <strong>{formatCurrencyBRL(revenueMetrics.completed)}</strong>
                </article>
                <article className="metric-card metric-card--finance">
                  <span>Ticket médio</span>
                  <strong>{formatCurrencyBRL(revenueMetrics.averageTicket)}</strong>
                </article>
              </div>
            </section>

            <KanbanBoard
              orders={orders}
              onOrdersChange={setOrders}
              onEditOrder={handleEditOrder}
            />
          </>
        ) : (
          <>
            <section className="hero">
              <div>
                <div className="hero__top">
                  <p className="eyebrow">Gestão de Pedidos</p>
                  <button type="button" className="hero__action" onClick={handleOpenModal}>
                    Nova Ordem
                  </button>
                </div>
                <h2>Todos os pedidos do restaurante</h2>
                <p className="hero__text">
                  Consulte a lista completa de pedidos, acompanhe o status e edite
                  qualquer pedido em uma única tabela operacional.
                </p>
              </div>
            </section>

            <section className="orders-page" aria-labelledby="orders-page-title">
              <header className="orders-page__header">
                <div>
                  <p className="eyebrow">Pedidos</p>
                  <h2 id="orders-page-title">Lista de Pedidos</h2>
                </div>
              </header>

              <div className="orders-toolbar">
                <label className="orders-toolbar__field">
                  <span className="sr-only">Buscar pedidos</span>
                  <input
                    type="search"
                    value={ordersSearch}
                    onChange={(event) => setOrdersSearch(event.target.value)}
                    placeholder="Buscar por cliente ou ID do pedido"
                  />
                </label>

                <label className="orders-toolbar__field orders-toolbar__field--select">
                  <span className="sr-only">Filtrar por status</span>
                  <select
                    value={ordersStatusFilter}
                    onChange={(event) =>
                      setOrdersStatusFilter(event.target.value as OrderStatusFilter)
                    }
                  >
                    <option value="all">Todos</option>
                    <option value="new">{orderStageLabels.new}</option>
                    <option value="preparing">{orderStageLabels.preparing}</option>
                    <option value="delivery">{orderStageLabels.delivery}</option>
                    <option value="completed">{orderStageLabels.completed}</option>
                  </select>
                </label>
              </div>

              <div className="orders-summary" aria-label="Resumo dos pedidos filtrados">
                <article className="orders-summary__card">
                  <span>Pedidos filtrados</span>
                  <strong>{filteredSummary.count}</strong>
                </article>
                <article className="orders-summary__card">
                  <span>Total filtrado</span>
                  <strong>{formatCurrencyBRL(filteredSummary.total)}</strong>
                </article>
                <article className="orders-summary__card">
                  <span>Ticket médio filtrado</span>
                  <strong>{formatCurrencyBRL(filteredSummary.averageTicket)}</strong>
                </article>
              </div>

              <div className="orders-table-wrap">
                <table className="orders-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Cliente</th>
                      <th>Status</th>
                      <th>Tipo</th>
                      <th>Pagamento</th>
                      <th>Data</th>
                      <th>Horário</th>
                      <th>Valor</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedFilteredOrders.map((order) => (
                      <tr
                        key={order.id}
                        className={
                          order.stage === "completed"
                            ? "orders-table__row orders-table__row--completed"
                            : "orders-table__row orders-table__row--active"
                        }
                      >
                        <td>{order.id}</td>
                        <td>{order.customerName}</td>
                        <td>
                          <span className={`status-pill status-pill--${order.stage}`}>
                            {orderStageLabels[order.stage]}
                          </span>
                        </td>
                        <td>{getOrderFulfillmentLabel(order.fulfillment)}</td>
                        <td>{order.paymentMethod}</td>
                        <td>{order.orderDate}</td>
                        <td>{order.orderTime}</td>
                        <td>R$ {order.orderValue}</td>
                        <td>
                          {order.stage !== "completed" ? (
                            <button
                              type="button"
                              className="table-action table-action--advance"
                              onClick={() => handleAdvanceOrder(order.id)}
                            >
                              {
                                advanceActionLabelByStage[
                                  order.stage as keyof typeof advanceActionLabelByStage
                                ]
                              }
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className={
                              order.stage === "completed"
                                ? "table-action table-action--subtle"
                                : "table-action"
                            }
                            onClick={() => handleEditOrder(order.id)}
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {sortedFilteredOrders.length === 0 ? (
                  <div className="orders-empty">
                    <p>Nenhum pedido encontrado com os filtros atuais.</p>
                  </div>
                ) : null}
              </div>

              <section className="top-items" aria-labelledby="top-items-title">
                <header className="top-items__header">
                  <div>
                    <p className="eyebrow">Análise rápida</p>
                    <h3 id="top-items-title">Itens mais vendidos</h3>
                  </div>
                </header>

                {topSellingItems.length > 0 ? (
                  <div className="top-items__list">
                    {topSellingItems.map((item) => (
                      <article key={item.name} className="top-items__row">
                        <strong>{item.name}</strong>
                        <span>{item.quantity} vendidos</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="top-items__empty">
                    <p>Nenhum item vendido ainda.</p>
                  </div>
                )}
              </section>

              <section className="top-items top-items--hours" aria-labelledby="top-hours-title">
                <header className="top-items__header">
                  <div>
                    <p className="eyebrow">Análise rápida</p>
                    <h3 id="top-hours-title">Pedidos por horário</h3>
                    {peakOrderHour ? (
                      <p className="top-items__insight">
                        Horário de pico: <strong>{peakOrderHour.hour}</strong> com{" "}
                        <strong>
                          {peakOrderHour.quantity}{" "}
                          {peakOrderHour.quantity === 1 ? "pedido" : "pedidos"}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                </header>

                {topOrderHours.length > 0 ? (
                  <div className="top-items__list">
                    {topOrderHours.map((hourEntry) => (
                      <article key={hourEntry.hour} className="top-items__row">
                        <strong>{hourEntry.hour}</strong>
                        <span>{hourEntry.quantity} pedidos</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="top-items__empty">
                    <p>Nenhum pedido registrado ainda.</p>
                  </div>
                )}
              </section>

              <section className="top-items top-items--days" aria-labelledby="top-days-title">
                <header className="top-items__header">
                  <div>
                    <p className="eyebrow">Análise rápida</p>
                    <h3 id="top-days-title">Pedidos por dia</h3>
                  </div>
                </header>

                {topOrderDays.length > 0 ? (
                  <div className="top-items__list">
                    {topOrderDays.map((dayEntry) => (
                      <article key={dayEntry.date} className="top-items__row">
                        <strong>{dayEntry.date}</strong>
                        <span>{dayEntry.quantity} pedidos</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="top-items__empty">
                    <p>Nenhum pedido registrado ainda.</p>
                  </div>
                )}
              </section>

              <section
                className="top-items top-items--active-status"
                aria-labelledby="top-active-status-title"
              >
                <header className="top-items__header">
                  <div>
                    <p className="eyebrow">Análise rápida</p>
                    <h3 id="top-active-status-title">Pedidos ativos</h3>
                    {busiestActiveStatus ? (
                      <p className="top-items__insight">
                        Status com mais pedidos ativos:{" "}
                        <strong>{busiestActiveStatus.label}</strong> com{" "}
                        <strong>
                          {busiestActiveStatus.quantity}{" "}
                          {busiestActiveStatus.quantity === 1 ? "pedido" : "pedidos"}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                </header>

                {activeOrdersByStatus.length > 0 ? (
                  <div className="top-items__list">
                    {activeOrdersByStatus.map((statusEntry) => (
                      <article key={statusEntry.stage} className="top-items__row">
                        <strong>{statusEntry.label}</strong>
                        <span>{statusEntry.quantity} pedidos ativos</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="top-items__empty">
                    <p>Nenhum pedido ativo no momento.</p>
                  </div>
                )}
              </section>
            </section>
          </>
        )}
      </main>

      {isModalOpen ? (
        <div className="modal-backdrop" role="presentation" onClick={handleCloseModal}>
          <section
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-order-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="order-modal__header">
              <div>
                <p className="eyebrow">{editingOrderId ? "Editar Pedido" : "Nova Ordem"}</p>
                <h3 id="create-order-title">
                  {editingOrderId ? "Atualizar pedido" : "Criar novo pedido"}
                </h3>
              </div>
              <button
                type="button"
                className="order-modal__close"
                aria-label="Fechar modal"
                onClick={handleCloseModal}
              >
                ×
              </button>
            </div>

            <form className="order-form" onSubmit={handleCreateOrder}>
              <label className="order-form__field">
                <span>Nome do cliente</span>
                <input
                  className={formErrors.customerName ? "order-form__input--error" : ""}
                  name="customerName"
                  value={formValues.customerName}
                  onChange={handleFieldChange}
                  placeholder="Nome do cliente"
                  aria-invalid={Boolean(formErrors.customerName)}
                />
                {formErrors.customerName ? (
                  <small className="order-form__error">{formErrors.customerName}</small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Itens do pedido</span>
                <textarea
                  ref={itemsFieldRef}
                  className={formErrors.items ? "order-form__input--error" : ""}
                  name="items"
                  value={formValues.items}
                  onChange={handleFieldChange}
                  placeholder="Hamburguer, batata, refrigerante"
                  rows={3}
                  aria-invalid={Boolean(formErrors.items)}
                />
                <small className="order-form__hint">Separe os itens por vírgula</small>
                {itemSuggestions.length > 0 ? (
                  <div className="order-form__suggestions" aria-label="Itens frequentes">
                    <span>Itens frequentes</span>
                    <div className="order-form__suggestions-list">
                      {itemSuggestions.map((item) => (
                        <button
                          key={item.name}
                          type="button"
                          className="order-form__suggestion"
                          onPointerDown={(event) => event.preventDefault()}
                          onClick={() => handleAddSuggestedItem(item.name)}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {formErrors.items ? (
                  <small className="order-form__error">{formErrors.items}</small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Entrega ou retirada</span>
                <select
                  name="fulfillment"
                  value={formValues.fulfillment}
                  onChange={handleFieldChange}
                >
                  <option value="Entrega">Entrega</option>
                  <option value="Retirada">Retirada</option>
                </select>
              </label>

              <label className="order-form__field">
                <span>Endereço</span>
                <input
                  className={formErrors.address ? "order-form__input--error" : ""}
                  name="address"
                  value={formValues.address}
                  onChange={handleFieldChange}
                  placeholder={
                    formValues.fulfillment === "Entrega"
                      ? "Rua, número e complemento"
                      : "Opcional para retirada"
                  }
                  aria-invalid={Boolean(formErrors.address)}
                />
                {formErrors.address ? (
                  <small className="order-form__error">{formErrors.address}</small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Método de pagamento</span>
                <select
                  className={formErrors.paymentMethod ? "order-form__input--error" : ""}
                  name="paymentMethod"
                  value={formValues.paymentMethod}
                  onChange={handleFieldChange}
                  aria-invalid={Boolean(formErrors.paymentMethod)}
                >
                  <option value="Pix">Pix</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Cartão de crédito">Cartão de crédito</option>
                  <option value="Cartão de débito">Cartão de débito</option>
                </select>
                {formErrors.paymentMethod ? (
                  <small className="order-form__error">{formErrors.paymentMethod}</small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Data do pedido</span>
                <input
                  name="orderDate"
                  type="date"
                  value={formValues.orderDate}
                  onChange={handleFieldChange}
                  readOnly={!editingOrderId}
                />
                {!editingOrderId ? (
                  <small className="order-form__hint">
                    Definida automaticamente no momento da criação
                  </small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Horário do pedido</span>
                <input
                  className={formErrors.orderTime ? "order-form__input--error" : ""}
                  name="orderTime"
                  value={formValues.orderTime}
                  onChange={handleFieldChange}
                  placeholder="18:45"
                  readOnly={!editingOrderId}
                  aria-invalid={Boolean(formErrors.orderTime)}
                />
                {!editingOrderId ? (
                  <small className="order-form__hint">
                    Definido automaticamente no momento da criação
                  </small>
                ) : null}
                {formErrors.orderTime ? (
                  <small className="order-form__error">{formErrors.orderTime}</small>
                ) : null}
              </label>

              <label className="order-form__field">
                <span>Valor do pedido (R$)</span>
                <input
                  className={formErrors.orderValue ? "order-form__input--error" : ""}
                  name="orderValue"
                  value={formValues.orderValue}
                  onChange={handleFieldChange}
                  placeholder="Ex: 25,90"
                  aria-invalid={Boolean(formErrors.orderValue)}
                />
                <small className="order-form__hint">Informe o valor total do pedido</small>
                {formErrors.orderValue ? (
                  <small className="order-form__error">{formErrors.orderValue}</small>
                ) : null}
              </label>

              <div className="order-form__actions">
                <button type="submit" className="hero__action">
                  {editingOrderId ? "Salvar Alterações" : "Criar Pedido"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default App;
