import type { CSSProperties } from "react";
import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import { getOrderFulfillmentLabel, type Order } from "../data/orders";

type OrderCardProps = {
  order: Order;
  className?: string;
  dragging?: boolean;
  listeners?: SyntheticListenerMap;
  attributes?: DraggableAttributes;
  nodeRef?: (element: HTMLElement | null) => void;
  style?: CSSProperties;
  onEdit?: () => void;
  onAdvance?: () => void;
  advanceLabel?: string;
  isDraggingDisabled?: boolean;
};

export function OrderCard({
  order,
  className = "",
  dragging = false,
  listeners,
  attributes,
  nodeRef,
  style,
  onEdit,
  onAdvance,
  advanceLabel,
  isDraggingDisabled = false,
}: OrderCardProps) {
  return (
    <article
      ref={nodeRef}
      style={style}
      className={`order-card${dragging ? " order-card--dragging" : ""}${className ? ` ${className}` : ""}`}
    >
      <div
        className={`order-card__body${isDraggingDisabled ? "" : " order-card__body--draggable"}`}
        {...attributes}
        {...listeners}
      >
        <div className="order-card__header">
          <div>
            <h3>{order.customerName}</h3>
            <p>{order.id}</p>
          </div>
          <span className="order-card__tag">{getOrderFulfillmentLabel(order.fulfillment)}</span>
        </div>

        <dl className="order-card__details">
          <div>
            <dt>Itens do pedido</dt>
            <dd>{order.items.join(", ")}</dd>
          </div>
          <div>
            <dt>Endereço</dt>
            <dd>{order.address}</dd>
          </div>
          <div>
            <dt>Pagamento</dt>
            <dd>{order.paymentMethod}</dd>
          </div>
          <div>
            <dt>Data do pedido</dt>
            <dd>{order.orderDate}</dd>
          </div>
          <div>
            <dt>Horário do pedido</dt>
            <dd>{order.orderTime}</dd>
          </div>
          <div className="order-card__value">
            <dt>Valor do pedido</dt>
            <dd>R$ {order.orderValue}</dd>
          </div>
        </dl>
      </div>

      {onEdit || onAdvance ? (
        <div className="order-card__footer">
          {onAdvance && advanceLabel ? (
            <button
              type="button"
              className="order-card__advance"
              onClick={onAdvance}
              onPointerDown={(event) => event.stopPropagation()}
            >
              {advanceLabel}
            </button>
          ) : null}

          {onEdit ? (
            <button
              type="button"
              className="order-card__edit"
              onClick={onEdit}
              onPointerDown={(event) => event.stopPropagation()}
            >
              Editar
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
