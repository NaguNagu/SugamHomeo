"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <main className="full-message"><h1>This page didn’t load</h1><p>Your records are safe. Try loading it again.</p><button className="primary-button" onClick={() => reset()}>Try again</button></main>; }
