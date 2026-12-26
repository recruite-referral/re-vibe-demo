// Only the demo API is used. Neither cookies nor account credentials are sent.
export const demoEndpoint=location.hostname==='localhost'||location.hostname==='127.0.0.1'
  ? '/api/pages-demo'
  : 'https://re-vibe-demo.tsuguaki-toya.chatgpt.site/api/pages-demo';
