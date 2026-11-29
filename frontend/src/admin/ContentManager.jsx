import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE, fetchJSON } from "../config/api";
import Icon, { ICON_NAMES } from "../components/Icon";
import Modal from "../components/Modal";

function IconPicker({ value, onChange }) {
  return (
    <div className="icon-picker" role="group" aria-label="Icon">
      {ICON_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          className={`icon-picker__option${value === name ? " is-selected" : ""}`}
          aria-pressed={value === name}
          aria-label={name}
          title={name}
          onClick={() => onChange(name)}
        >
          <Icon name={name} size={20} />
        </button>
      ))}
    </div>
  );
}

const MAX_UPLOAD_MB = 25; // the server enforces its own limit; this just fails fast

// "ess-portal_guide.pdf" -> "ess portal guide"
const titleFromFilename = (name) => name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim();

function PdfUpload({ href, onUploaded }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uploadedName, setUploadedName] = useState("");

  async function choose(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!file) return;
    setError("");
    if (!/\.pdf$/i.test(file.name)) return setError("Choose a PDF file.");
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      return setError(`That file is larger than ${MAX_UPLOAD_MB} MB.`);
    }
    setBusy(true);
    try {
      const result = await fetchJSON(
        `${API_BASE}/admin/uploads?filename=${encodeURIComponent(file.name)}`,
        { method: "POST", body: file, headers: { "Content-Type": "application/pdf" } }
      );
      setUploadedName(file.name);
      onUploaded(result.url, titleFromFilename(file.name));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-upload">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={choose}
        hidden
        aria-label="PDF file"
      />
      <button
        type="button"
        className="admin-btn admin-btn--small"
        onClick={() => inputRef.current.click()}
        disabled={busy}
      >
        {busy ? "Uploading…" : "Upload PDF"}
      </button>
      {uploadedName && !busy && !error && (
        <span className="admin-muted">Uploaded {uploadedName}. Save to publish it.</span>
      )}
      {href && !busy && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="admin-link">
          Preview current link
        </a>
      )}
      {error && <span className="admin-error admin-upload__error" role="alert">{error}</span>}
    </div>
  );
}

function ItemForm({ resource, item, onSaved, onCancel }) {
  const [values, setValues] = useState(() => {
    const initial = {};
    for (const field of resource.fields) {
      initial[field.name] = item?.[field.name] ?? resource.defaults[field.name] ?? "";
    }
    return initial;
  });
  const [republish, setRepublish] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {};
    for (const field of resource.fields) {
      const value = values[field.name];
      payload[field.name] = typeof value === "string" ? value.trim() : value;
    }
    if (resource.republish && item) payload.republish = republish;

    try {
      const base = `${API_BASE}/admin/${resource.key}`;
      const saved = item
        ? await fetchJSON(`${base}/${item.id}`, { method: "PUT", json: payload })
        : await fetchJSON(base, { method: "POST", json: payload });
      onSaved(saved, Boolean(item));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="admin-form">
      {error && <p className="admin-error" role="alert">{error}</p>}

      {resource.fields.map((field) => {
        const id = `f-${field.name}`;
        const help = field.help ? <small id={`${id}-help`}>{field.help}</small> : null;

        if (field.type === "checkbox") {
          return (
            <label key={field.name} className="admin-check" htmlFor={id}>
              <input
                id={id}
                type="checkbox"
                checked={Boolean(values[field.name])}
                onChange={(e) => set(field.name, e.target.checked)}
              />
              <span>{field.label}</span>
            </label>
          );
        }

        if (field.type === "icon") {
          return (
            <div key={field.name} className="admin-field">
              <span>{field.label}</span>
              <IconPicker value={values[field.name]} onChange={(v) => set(field.name, v)} />
            </div>
          );
        }

        const Control = field.type === "textarea" ? "textarea" : "input";
        const control = (
          <label key={field.name} className="admin-field" htmlFor={id}>
            <span>{field.label}</span>
            <Control
              id={id}
              className="admin-input"
              value={values[field.name]}
              onChange={(e) => set(field.name, e.target.value)}
              required={field.required}
              maxLength={field.maxLength}
              rows={field.type === "textarea" ? 4 : undefined}
              aria-describedby={help ? `${id}-help` : undefined}
              autoFocus={field.name === resource.fields[0].name}
            />
            {help}
          </label>
        );

        if (!field.upload) return control;
        return (
          <div key={field.name} className="admin-field-group">
            {control}
            <PdfUpload
              href={values[field.name]}
              onUploaded={(url, suggestedTitle) => {
                set(field.name, url);
                // Fill the title from the file name only if nothing is typed yet.
                setValues((v) => (v.title ? v : { ...v, title: suggestedTitle }));
              }}
            />
          </div>
        );
      })}

      {resource.republish && item && (
        <label className="admin-check" htmlFor="f-republish">
          <input
            id="f-republish"
            type="checkbox"
            checked={republish}
            onChange={(e) => setRepublish(e.target.checked)}
          />
          <span>{resource.republishLabel}</span>
        </label>
      )}

      <div className="admin-form__actions">
        <button type="button" className="admin-btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export default function ContentManager({ resource, role }) {
  const base = `${API_BASE}/admin/${resource.key}`;
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | item

  const load = useCallback(async () => {
    try {
      setItems(await fetchJSON(base));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [base]);

  useEffect(() => {
    setItems(null);
    setNotice("");
    setEditing(null);
    load();
  }, [load]);

  async function move(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next); // optimistic; reload if the server disagrees
    try {
      await fetchJSON(`${base}/reorder`, { method: "POST", json: { ids: next.map((i) => i.id) } });
      setNotice("");
    } catch (err) {
      setError(err.message);
      load();
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”? This can't be undone.`)) return;
    try {
      await fetchJSON(`${base}/${item.id}`, { method: "DELETE" });
      setItems((list) => list.filter((i) => i.id !== item.id));
      setNotice(`Deleted “${item.title}”.`);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function saved(row, wasEdit) {
    setEditing(null);
    await load(); // show the confirmation only once the list is up to date
    setNotice(`${wasEdit ? "Saved" : "Added"} “${row.title}”.`);
  }

  return (
    <section>
      <div className="admin-panel__head">
        <div>
          <h2>{resource.label}</h2>
          <p className="admin-muted">{resource.description}</p>
        </div>
        <button type="button" className="admin-btn admin-btn--primary" onClick={() => setEditing("new")}>
          Add {resource.noun}
        </button>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {items === null && !error && <p className="admin-muted">Loading…</p>}

      {items && items.length === 0 && (
        <div className="admin-empty">
          <p>No {resource.label.toLowerCase()} yet.</p>
          <p className="admin-muted">Choose “Add {resource.noun}” to create the first one.</p>
        </div>
      )}

      {items && items.length > 0 && (
        <ul className="admin-list">
          {items.map((item, index) => {
            const visible = item[resource.enabledField];
            return (
              <li key={item.id} className={`admin-row${resource.hasIcon ? "" : " admin-row--plain"}${visible ? "" : " is-hidden"}`}>
                {resource.hasIcon && (
                  <span className="admin-row__icon"><Icon name={item.icon} size={20} /></span>
                )}
                <div className="admin-row__main">
                  <strong>{item.title}</strong>
                  <span className="admin-row__sub">{resource.subtitle(item)}</span>
                </div>
                <div className="admin-row__meta">
                  {!visible && <span className="admin-badge">Hidden</span>}
                  {resource.meta && <span className="admin-muted">{resource.meta(item)}</span>}
                </div>
                <div className="admin-row__actions">
                  {resource.sortable && (
                    <>
                      <button
                        type="button"
                        className="admin-btn admin-btn--small"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${item.title} up`}
                        title="Move up"
                      >↑</button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--small"
                        onClick={() => move(index, 1)}
                        disabled={index === items.length - 1}
                        aria-label={`Move ${item.title} down`}
                        title="Move down"
                      >↓</button>
                    </>
                  )}
                  <button type="button" className="admin-btn admin-btn--small" onClick={() => setEditing(item)}>
                    Edit
                  </button>
                  {role === "admin" && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--small admin-btn--danger"
                      onClick={() => remove(item)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={editing === "new" ? `Add ${resource.noun}` : `Edit ${resource.noun}`}
        >
          <ItemForm
            resource={resource}
            item={editing === "new" ? null : editing}
            onSaved={saved}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </section>
  );
}
