/** The server's own explanation of a failed request, otherwise `fallback`. */
export function errorText(err, fallback) {
  const message = err?.response?.data?.message;
  if (message) return message;
  if (err?.request && !err.response) return `${String(fallback).replace(/\.?$/, ".")} Please check your internet connection.`;
  return fallback;
}
