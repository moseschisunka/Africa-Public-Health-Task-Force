---
title: "Cholera, water and a flood"
summary: "A cholera model with two routes of transmission and a water reservoir. Add a flood, then test WASH and vaccination before and after it."
engine: cholera
disease: Cholera
status: Experimental
version: "0.1"
updated: 2026-12-03
authors: [moses-chisunka]
question: "Does it matter whether WASH and vaccines arrive before the rains or after them?"
assumptions:
  - "Two routes of infection, direct contact and contaminated water, in the style of the SIWR model of Tien and Earn (2010)."
  - "Infectious people contaminate one shared water reservoir; bacteria in it decay at a constant rate."
  - "A flood multiplies waterborne transmission for 30 days."
  - "WASH reduces waterborne exposure by a fixed share from the day the response starts."
  - "The vaccine campaign takes two weeks and protection lasts for the simulation."
limitations:
  - "One reservoir cannot represent separate wells, rivers, vendors and households."
  - "Asymptomatic infection, waning immunity and under-reporting are left out."
  - "The flood effect is a simple multiplier, not a hydrological model."
  - "Parameters are illustrative, not fitted to any outbreak."
order: 2
---
Cholera spreads in two ways at once: quickly, from person to person and through food within households, and more slowly through water that infected people contaminate. That second route is why outbreaks surge after floods and why they can smoulder for months.

This model keeps both routes and adds a climate shock. Set a flood, then compare a response that starts before it with one that starts after. This is the simplest version of an idea we care about: **climate-informed surveillance** should buy the weeks that make pre-emptive action possible.
