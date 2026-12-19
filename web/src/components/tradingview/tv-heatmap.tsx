"use client";

export function TvHeatmap() {
  return (
    <div>
      <div className="tv-widget-wrap" style={{ height: 420 }}>
        <iframe
          title="Forex heatmap"
          src="https://s.tradingview.com/embed-widget-forex-heat-map/?locale=en#%7B%22width%22%3A%22100%25%22%2C%22height%22%3A%22400%22%2C%22currencies%22%3A%5B%22EUR%22%2C%22USD%22%2C%22JPY%22%2C%22GBP%22%2C%22CHF%22%2C%22AUD%22%2C%22CAD%22%2C%22NZD%22%5D%2C%22isTransparent%22%3Atrue%2C%22colorTheme%22%3A%22dark%22%2C%22gridLineColor%22%3A%22rgba(36%2C%2045%2C%2064%2C%200.5)%22%7D"
          style={{ width: "100%", height: "100%", border: 0 }}
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      </div>
      <p className="tv-attribution">Forex heatmap — display only.</p>
    </div>
  );
}