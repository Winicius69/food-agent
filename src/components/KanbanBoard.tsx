import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  advanceActionLabelByStage,
  boardColumns,
  nextStageByStage,
  type Order,
  type OrderStage,
} from "../data/orders";
import { OrderCard } from "./OrderCard";

type KanbanBoardProps = {
  orders: Order[];
  onOrdersChange: (orders: Order[]) => void;
  onEditOrder: (orderId: string) => void;
};

export function KanbanBoard({ orders, onOrdersChange, onEditOrder }: KanbanBoardProps) {
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
  );

  const activeOrder = useMemo(
    () => orders.find((order) => order.id === activeOrderId) ?? null,
    [activeOrderId, orders],
  );

  function getColumnFromOverId(overId: string | null | undefined): OrderStage | null {
    if (!overId) {
      return null;
    }

    if (boardColumns.some((column) => column.key === overId)) {
      return overId as OrderStage;
    }

    return orders.find((order) => order.id === overId)?.stage ?? null;
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveOrderId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    const activeId = String(event.active.id);
    const nextStage = getColumnFromOverId(event.over?.id ? String(event.over.id) : null);

    setActiveOrderId(null);

    if (!nextStage) {
      return;
    }

    onOrdersChange(
      orders.map((order) =>
        order.id === activeId ? { ...order, stage: nextStage } : order,
      ),
    );
  }

  function handleAdvanceOrder(orderId: string) {
    onOrdersChange(
      orders.map((order) => {
        if (order.id !== orderId) {
          return order;
        }

        const nextStage = nextStageByStage[order.stage];

        return nextStage ? { ...order, stage: nextStage } : order;
      }),
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveOrderId(null)}
    >
      <section className="board" aria-label="Quadro de pedidos do restaurante">
        {boardColumns.map((column) => {
          const columnOrders = orders.filter((order) => order.stage === column.key);

          return (
            <KanbanColumn
              key={column.key}
              stage={column.key}
              title={column.title}
              orders={columnOrders}
              onEditOrder={onEditOrder}
              onAdvanceOrder={handleAdvanceOrder}
            />
          );
        })}
      </section>

      <DragOverlay>
        {activeOrder ? (
          <OrderCard
            order={activeOrder}
            className="order-card--overlay"
            isDraggingDisabled
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

type KanbanColumnProps = {
  stage: OrderStage;
  title: string;
  orders: Order[];
  onEditOrder: (orderId: string) => void;
  onAdvanceOrder: (orderId: string) => void;
};

function KanbanColumn({ stage, title, orders, onEditOrder, onAdvanceOrder }: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: stage,
    data: { stage },
  });
  const orderCountLabel = `${orders.length} ${orders.length === 1 ? "pedido" : "pedidos"}`;

  return (
    <div className="board-column">
      <header className="board-column__header">
        <div>
          <h2>{title}</h2>
          <p>{orderCountLabel}</p>
        </div>
        <span className="board-column__count">{orders.length}</span>
      </header>

      <div
        ref={setNodeRef}
        className={`board-column__content${isOver ? " board-column__content--over" : ""}`}
      >
        {orders.map((order) => (
          <DraggableOrderCard
            key={order.id}
            order={order}
            onEditOrder={onEditOrder}
            onAdvanceOrder={onAdvanceOrder}
          />
        ))}
      </div>
    </div>
  );
}

function DraggableOrderCard({
  order,
  onEditOrder,
  onAdvanceOrder,
}: {
  order: Order;
  onEditOrder: (orderId: string) => void;
  onAdvanceOrder: (orderId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: order.id,
    data: { stage: order.stage },
  });

  return (
    <OrderCard
      nodeRef={setNodeRef}
      order={order}
      dragging={isDragging}
      attributes={attributes}
      listeners={listeners}
      onEdit={() => onEditOrder(order.id)}
      onAdvance={nextStageByStage[order.stage] ? () => onAdvanceOrder(order.id) : undefined}
      advanceLabel={advanceActionLabelByStage[order.stage]}
      style={{
        transform: CSS.Translate.toString(transform),
      }}
    />
  );
}
