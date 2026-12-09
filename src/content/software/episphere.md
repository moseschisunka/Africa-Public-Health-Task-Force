---
name: "EpiSphere"
summary: "Open-source software for district disease surveillance. Each week it shows which reported counts are above what is usual, and which health units sent no report, so an officer knows who to call."
category: Disease surveillance
stage: Prototype
users: "District and national surveillance officers, public health institutes"
features:
  - "Weekly counts added from a CSV file, with every refused row explained before anything is saved"
  - "Signals: counts above what is usual for that unit at that time of year, each with its reason"
  - "Silent units: who sent no report, never counted as zero cases"
  - "A record of what was found when each signal was checked"
  - "A two-year chart for every unit and disease, with the usual range behind it"
  - "Runs offline on one computer and stores weekly counts only, with no patient records"
stack: [Python, SQLite]
repo: https://github.com/moseschisunka/EpiSphere
demo: https://moseschisunka.github.io/EpiSphere/
updated: 2026-12-09
order: 1
---
EpiSphere is where the task force's surveillance thinking becomes software. It does one job: each week it shows a district surveillance officer which counts need a call.

You can try it now. The live demonstration uses made-up data, and nothing can be saved there. To use it with real reports, an officer runs it on their own computer, where the data stays.

It is an early version. Its method has been measured on simulated reports, where it found 82% to 88% of outbreaks at about two to three false flags a week across a district. It has not yet been tested on real historical reports, and it has no sign-in yet, so it is not for sharing over a network. The next steps are a test on real district-level data, alignment with Integrated Disease Surveillance and Response (IDSR) reporting, and sign-in so that a team can share one copy.

EpiSphere is open source under the GNU Affero General Public License, version 3.
