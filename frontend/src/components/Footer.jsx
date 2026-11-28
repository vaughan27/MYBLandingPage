export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__row">
        <p>&copy; {new Date().getFullYear()} Morad Yousuf Behbehani </p>
        <nav aria-label="Footer links">
          <a href="http://192.0.15.99" target="_blank" rel="noopener noreferrer">IT Support</a>
          <a href="/assets/pdfs/emp-handbook.pdf" target="_blank" rel="noopener noreferrer">Handbook</a>
          <a href="#/admin">Staff login</a>
        </nav>
      </div>
    </footer>
  );
}
