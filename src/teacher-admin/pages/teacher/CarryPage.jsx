import { useState } from "react";
import { Backpack, Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import ProgressBar from "../../components/ProgressBar";
import SegmentedTabs from "../../components/SegmentedTabs";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";

const CATEGORIES = ["Books", "Files", "Notes", "Materials"];

export default function CarryPage() {
  const { carry, actions } = useTeacherData();
  const { notify } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Materials");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null); // { id, value }

  const packed = carry.filter((i) => i.done).length;
  const percent = carry.length ? Math.round((packed / carry.length) * 100) : 0;

  async function add(event) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return notify("Please enter an item name.", "warn");
    if (carry.some((i) => i.name.toLowerCase() === clean.toLowerCase())) {
      return notify("This item is already in your checklist!", "warn");
    }
    await actions.addCarryItem({ name: clean, category });
    setName("");
    notify("Item added");
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editing) return;
    const clean = editing.value.trim();
    if (!clean) return notify("Please enter an item name.", "warn");
    if (carry.some((i) => i.id !== editing.id && i.name.toLowerCase() === clean.toLowerCase())) {
      return notify("This item already exists!", "warn");
    }
    await actions.updateCarryItem(editing.id, { name: clean });
    setEditing(null);
    notify("Item updated");
  }

  async function remove(item) {
    if (editing?.id === item.id) setEditing(null);
    await actions.deleteCarryItem(item.id);
    notify("Item deleted");
  }

  async function reset() {
    await actions.resetCarryItems();
    notify("All items unchecked");
  }

  const groups = (filter === "all" ? CATEGORIES : [filter])
    .map((cat) => ({ cat, items: carry.filter((i) => i.category === cat) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageHeader
        eyebrow="PACK SMART"
        title="Things to Carry"
        subtitle="Books, files, notes and teaching materials for the day."
        icon={Backpack}
      />

      <section className="card page-card">
        <div className="ta-card-title-row">
          <h2>
            {packed}/{carry.length} packed
          </h2>
          <button type="button" className="edit-btn" onClick={reset} disabled={packed === 0}>
            <RotateCcw size={14} style={{ marginRight: 6 }} /> Uncheck all
          </button>
        </div>
        <ProgressBar value={percent} label="Items packed" />

        <form className="ta-form" onSubmit={add} style={{ marginBottom: 0 }}>
          <label className="ta-field ta-field-wide">
            <span>New item</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an item to carry" maxLength={80} />
          </label>
          <label className="ta-field">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="ta-form-actions">
            <button className="add-btn" type="submit">
              <Plus size={16} /> Add item
            </button>
          </div>
        </form>
      </section>

      <section className="card page-card">
        <div className="ta-toolbar">
          <h2>Checklist</h2>
          <SegmentedTabs
            label="Filter by category"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              ...CATEGORIES.map((c) => ({ value: c, label: c })),
            ]}
          />
        </div>

        {groups.length === 0 && <p className="empty-message">No items here yet. Add something to carry.</p>}

        {groups.map(({ cat, items }) => (
          <div className="ta-carry-group" key={cat}>
            <p className="ta-group-title">
              {cat} · {items.filter((i) => i.done).length}/{items.length}
            </p>
            <div className="checklist-box">
              {items.map((item) => (
                <div className="checklist-row" key={item.id}>
                  {editing?.id === item.id ? (
                    <form className="inline-edit" onSubmit={saveEdit}>
                      <input
                        autoFocus
                        value={editing.value}
                        maxLength={80}
                        aria-label="Edit item name"
                        onChange={(e) => setEditing((old) => ({ ...old, value: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditing(null);
                        }}
                      />
                      <button className="edit-save" type="submit" aria-label="Save">
                        <Check size={15} />
                      </button>
                      <button className="edit-cancel" type="button" onClick={() => setEditing(null)} aria-label="Cancel edit">
                        <X size={15} />
                      </button>
                    </form>
                  ) : (
                    <label>
                      <input type="checkbox" checked={item.done} onChange={() => actions.toggleCarryItem(item.id)} />
                      <span className={item.done ? "completed" : ""}>{item.name}</span>
                    </label>
                  )}
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => setEditing({ id: item.id, value: item.name })}
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="icon-button" onClick={() => remove(item)} aria-label={`Delete ${item.name}`}>
                      <Trash2 size={14} />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
