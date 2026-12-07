import { useState } from 'react';
import SuggestionsPage from './SuggestionsPage.jsx';
import TodayMinutes from './TodayMinutes.jsx';
import Nudges from './Nudges.jsx';
import Goals from './Goals.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';

export default function Popup() {
  const [view, setView] = useState('home'); // 'home' or 'suggestions'

  return (
    <div className="panel">
      <header className="topbar">
        <span className="wordmark">
          <span className="wordmark-ring" aria-hidden="true" />
          LivingOS
        </span>
        <ThemeSwitch />
      </header>

      {view === 'suggestions' ? (
        <SuggestionsPage onBack={() => setView('home')} />
      ) : (
        <main className="home">
          <TodayMinutes />
          <Nudges onOpenSuggestions={() => setView('suggestions')} />
          <Goals />
        </main>
      )}
    </div>
  );
}
