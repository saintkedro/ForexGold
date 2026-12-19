"use client";

export function TvForexCrossRates() {
  return (
    <div>
      <div className="tv-widget-wrap" style={{ height: 400 }}>
        <iframe
          title="Forex cross rates"
          src="https://s.tradingview.com/widgetembed/?frameElementId=tradingview_forex_cross&symbol=FX_IDC%3AEURUSD&interval=D&hidesidetoolbar=1&symboledit=0&saveimage=0&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1&timezone=Etc%2FUTC&withdateranges=1&showpopupbutton=0&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=en&utm_source=&utm_medium=widget&utm_campaign=chart&utm_term=FX_IDC%3AEURUSD"
          style={{ width: "100%", height: "100%", border: 0 }}
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      </div>
      <p className="tv-attribution">Forex cross rates widget — display only.</p>
    </div>
  );
}