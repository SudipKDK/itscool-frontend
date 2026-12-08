"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <title>Error · itscool</title>
        <div style={{ textAlign: "center", padding: 16 }}>
          <h1 style={{ fontSize: 24, fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ color: "#5b6779", fontSize: 14 }}>Please try again. If it keeps happening, contact your administrator.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 16, height: 36, padding: "0 16px", borderRadius: 8, border: 0, background: "#0e716a", color: "#fff", cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
