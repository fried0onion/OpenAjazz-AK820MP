import React from 'react';

const DISCLAIMER =
  'This project was 100% vibecoded. Nobody is forcing you to clone, run, or use it. If you have philosophical objections to vibecoded software, feel free to close this tab.';

export const AiDisclaimer: React.FC = () => (
  <aside className="ai-banner" role="note" aria-label="AI disclaimer">
    <span className="eyebrow">AI disclaimer</span>
    <p>{DISCLAIMER}</p>
  </aside>
);
