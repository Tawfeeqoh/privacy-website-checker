/**
 * A clearly labelled fictional sample page, so a recruiter can see a full
 * report with no backend and no real business being judged.
 * It is deliberately mixed: some things done right, some classic gaps.
 * The business is fictional and deliberately not tied to one country,
 * so the same sample can be judged under any framework.
 */
export const SAMPLE_URL = 'https://sample-cleaning.example';

export const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <title>Sparkle Cleaning Co</title>
  <script src="https://www.googletagmanager.com/gtag/js?id=G-SAMPLE"></script>
  <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
  <script src="https://static.hotjar.com/c/hotjar-000000.js"></script>
</head>
<body>
  <header>
    <h1>Sparkle Cleaning Co</h1>
    <p>Home and office cleaning, booked online. Call us on +1 555 010 2030.</p>
    <a href="/contact">Contact</a>
  </header>
  <main>
    <h2>Book a clean</h2>
    <form action="/book" method="post">
      <label>Full name <input type="text" name="full_name" /></label>
      <label>Email address <input type="email" name="email" /></label>
      <label>Phone number <input type="tel" name="phone" /></label>
      <button type="submit">Request booking</button>
    </form>
    <h2>Cleaning tips, monthly</h2>
    <form action="/newsletter" method="post">
      <label>Email address <input type="email" name="newsletter_email" /></label>
      <button type="submit">Subscribe to our newsletter</button>
    </form>
  </main>
  <footer>
    <p>Sparkle Cleaning Co, 12 Market Street.</p>
    <a href="mailto:hello@sample-cleaning.example">hello@sample-cleaning.example</a>
  </footer>
</body>
</html>`;
