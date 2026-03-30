type View = "dashboard" | "orders";

const menuItems: Array<{
  label: string;
  view: View;
}> = [
  { label: "Painel", view: "dashboard" },
  { label: "Pedidos", view: "orders" },
];

type SidebarProps = {
  activeView: View;
  onNavigate: (view: View) => void;
  activeOrdersCount: number;
};

export function Sidebar({ activeView, onNavigate, activeOrdersCount }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand__badge">FA</div>
        <div>
          <h1>Food Agent</h1>
          <p>Sistema Inteligente para Restaurantes</p>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label="Sidebar">
        {menuItems.map((item) => (
          <button
            key={item.label}
            type="button"
            className={`nav-item${item.view === activeView ? " nav-item--active" : ""}`}
            onClick={() => onNavigate(item.view)}
            aria-current={item.view === activeView ? "page" : undefined}
          >
            <span className="nav-item__dot" aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar__footer">
        <p>Visão geral da operação</p>
        <strong>
          {activeOrdersCount} {activeOrdersCount === 1 ? "pedido ativo" : "pedidos ativos"}
        </strong>
      </div>
    </aside>
  );
}
