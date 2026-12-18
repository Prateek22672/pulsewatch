export default function ErrorBanner({ error }) {
  if (!error) return null;
  return <div className="banner" role="alert">{error.message}</div>;
}
