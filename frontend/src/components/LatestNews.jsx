import { useContent } from "../hooks/useContent";

export default function LatestNews() {
  const { data: news, loading } = useContent("news");

  if (loading || news.length === 0) return null;

  return (
    <section className="latest-news">
      <div className="container">
        <span className="eyebrow">
          MYB UPDATES
        </span>
        <h2 className="section-heading">Latest news</h2>
        <p className="title-description">
          Get a scoop of the latest and most exciting happenings of the company.
        </p>
        <ul className="latest-news__list">
          {news.map((item) => (
            <li key={item.id}>
              {item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  {item.title}
                </a>
              ) : (
                <strong>{item.title}</strong>
              )}
              {item.summary && <p>{item.summary}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
