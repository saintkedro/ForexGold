"use client";

export function TvEconomicCalendar() {
  return (
    <div>
      <div className="tv-widget-wrap" style={{ height: 480 }}>
        <iframe
          title="Economic calendar"
          src="https://s.tradingview.com/embed-widget-events/?locale=en#%7B%22colorTheme%22%3A%22dark%22%2C%22isTransparent%22%3Atrue%2C%22width%22%3A%22100%25%22%2C%22height%22%3A%22460%22%2C%22importanceFilter%22%3A%220%2C1%2C-1%22%2C%22currencyFilter%22%3A%5B%22USD%22%2C%22EUR%22%2C%22GBP%22%2C%22JPY%22%2C%22AUD%22%2C%22CAD%22%2C%22CHF%22%2C%22NZD%22%5D%7D"
          style={{ width: "100%", height: "100%", border: 0 }}
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      </div>
      <p className="tv-attribution">Economic calendar — display only.</p>
    </div>
  );
}