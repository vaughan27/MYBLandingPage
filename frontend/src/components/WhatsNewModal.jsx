import Modal from "./Modal";
import { useContent } from "../hooks/useContent";

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function WhatsNewModal({ onClose }) {
  const { data: items, loading } = useContent("whats-new");

  return (
    <Modal open onClose={onClose} title="What's New">
      {loading ? null : items.length === 0 ? (
        <p>Nothing new right now.</p>
      ) : (
        <ul className="whats-new-modal__list">
          {items.map((item) => (
            <li key={item.id}>
              <div className="whats-new-modal__item-head">
                <h3>
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                </h3>
                {item.published_at && (
                  <span className="whats-new-modal__date">
                    {formatDate(item.published_at)}
                  </span>
                )}
              </div>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
