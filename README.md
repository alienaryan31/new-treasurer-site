# Treasurer Dashboard (Local static site)

This is a simple static Treasurer Dashboard that matches the pasted mockup. It stores data in `localStorage` and provides:

- Add income/expense transactions and assign them to funds
- Funds summary with opening/additions/utilized/current balances
- Recent transactions list with delete
- Fund utilization pie chart (Chart.js)
- Budget vs Actual table (category-based)
- Export transactions as CSV, print view, and local persistence

How to run
- Open `index.html` in your browser. For best results serve via a local static server (e.g., Python):

```bash
# from the project folder
python -m http.server 8000
# then open http://localhost:8000
```

Notes
- Data is saved to browser `localStorage` under key `treasurerData_v1`.
- You can clear data using the "Clear All" button.

Files
- index.html - main UI
- styles.css - styles
- app.js - application logic
