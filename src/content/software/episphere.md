---
name: "EpiSphere"
summary: "An open-source disease surveillance and early-warning platform. It takes in case data, watches for unusual increases, forecasts the weeks ahead and puts the picture on a dashboard."
category: Disease surveillance
stage: Prototype
users: "District and national surveillance officers, public health institutes"
features:
  - "Case data upload from CSV and Excel, with validation"
  - "Automated outbreak detection (statistical thresholds, CUSUM, seasonal baselines, anomaly detection)"
  - "Short-term forecasting with automatic model selection"
  - "Country and regional dashboards with maps and time series"
  - "Alert centre with severity levels and resolution tracking"
  - "Role-based access and audit logging"
stack: [Python, FastAPI, PostgreSQL, Next.js]
repo: https://github.com/moseschisunka/EpiSphere
order: 1
---
EpiSphere is where the task force's surveillance thinking becomes software. It is a working prototype, not yet deployed in a health system. The next steps are a pilot with real district-level data, alignment with Integrated Disease Surveillance and Response (IDSR) reporting, and an offline-first data entry flow for facilities with unreliable connectivity.
