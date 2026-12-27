'use client';
export default function GlobalError({reset}:{reset:()=>void}) {
  return <html lang="en"><body><main style={{fontFamily:'system-ui',maxWidth:600,margin:'10vh auto',padding:24}}><h1>Website temporarily unavailable</h1><p>Please try again shortly.</p><button onClick={reset}>Try again</button></main></body></html>;
}
