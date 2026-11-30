# Tradeframe

A local USD trading journal for tracking stock and ETF positions, recording exits and reviewing realized performance.

## Run locally

Install Node.js 22 or later and run the following command from the repository directory.

```sh
npm start
```

Open **http://127.0.0.1:4178**. The server listens on the loopback interface. The app runs without package installation, API credentials or external services.

## Using the dashboard

- Explore the fictional trades in **Demo workspace**. Choose **Personal workspace** in the top bar to start your own journal.
- Select **Log trade** to record a long or short trade. Enter the quantity, prices in USD and total fees for the trade. Fractional quantities are supported.
- Use **Open positions → Manage** to record an exit price and date. Each entry represents one trade with a single entry and an optional full exit. For partial exits, record separate lots and allocate the fees between them.
- Use **Trade journal** to find, edit or delete a trade. Symbols are searchable and the status filter shows open or closed trades.
- Review all-time metrics in **Overview**. Each chart range accumulates net realized P&L from the start of that range. Hover over the chart or focus it and use the arrow keys to inspect dates.

### Performance calculations

Long trades earn the exit price minus the entry price, multiplied by the quantity. Short trades reverse the price difference. Total fees are deducted once when the trade closes. Each trade's realized result is rounded to cents before aggregation.

Win rate is the share of closed trades with a positive net result. Profit factor divides the sum of net gains by the absolute sum of net losses. Open trades appear in the positions view and contribute to realized performance when closed.

### Storage

Trades and the selected workspace are stored in this browser profile for the exact local address you open. Use the same browser, hostname and port to return to your journal. Clearing site data removes saved trades. Market prices and executions are entered manually.

## Tests

```sh
npm test
```
